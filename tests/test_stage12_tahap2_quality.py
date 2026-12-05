import json
import os
import re
import socket
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def test_f10_f12_f15_f16_static_and_export_contracts() -> None:
    # F-12: Zero toISOString().slice(0, 10) in src/ and no colored 📅 emoji in CommandPalette
    src_files = list((ROOT / "src").rglob("*.ts")) + list((ROOT / "src").rglob("*.tsx"))
    utc_slices = [
        str(p.relative_to(ROOT))
        for p in src_files
        if "toISOString().slice(0, 10)" in p.read_text(encoding="utf-8")
    ]
    assert not utc_slices, f"F-12: Remaining UTC date slices found in {utc_slices}"
    palette = (ROOT / "src" / "features" / "command-palette" / "CommandPalette.tsx").read_text(encoding="utf-8")
    assert '"📅"' not in palette, "F-12: CommandPalette journal must use monochrome 'calendar' icon"

    # F-15: DbPool timeout & graceful startup in Rust
    pool_rs = (ROOT / "src-tauri" / "src" / "db" / "pool.rs").read_text(encoding="utf-8")
    assert "wait_timeout" in pool_rs, "F-15: DbPool::acquire must use wait_timeout"
    lib_rs = (ROOT / "src-tauri" / "src" / "lib.rs").read_text(encoding="utf-8")
    assert ".expect(" not in lib_rs, "F-15: lib.rs must not panic with .expect()"

    # F-16: Reduced motion & accessible interactive elements
    globals_css = (ROOT / "src" / "styles" / "globals.css").read_text(encoding="utf-8")
    assert "prefers-reduced-motion: reduce" in globals_css, "F-16: globals.css missing reduced-motion rule"
    editor_tsx = (ROOT / "src" / "features" / "editor" / "NotmeEditor.tsx").read_text(encoding="utf-8")
    assert '<span\n                role="button"' not in editor_tsx and 'role="button"' not in editor_tsx

    # F-10: Relation/Rollup stubs removed & Export Markdown/HTML supports custom blocks via Bun eval
    prop_modal = (ROOT / "src" / "features" / "database" / "PropertyEditorModal.tsx").read_text(encoding="utf-8")
    assert 'type: "relation"' not in prop_modal and 'type: "rollup"' not in prop_modal

    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"
    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    js_check = r"""
import { tiptapDocToMarkdown, pageToHtml } from "./src/lib/export-import.ts";
import { getLocalDateString } from "./src/lib/date.ts";

const doc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Judul <script>alert(1)</script>" }] },
    { type: "mathBlock", attrs: { formula: "E = mc^2" } },
    { type: "mermaidBlock", attrs: { chart: "flowchart LR\n  A --> B" } },
    { type: "toggle", attrs: { title: "Detail" }, content: [{ type: "paragraph", content: [{ type: "text", text: "Isi toggle" }] }] },
    { type: "columnsBlock", attrs: { cols: 2, titles: ["Kiri", "Kanan"], items: ["Satu", "Dua"] } },
    { type: "table", content: [
      { type: "tableRow", content: [
        { type: "tableHeader", content: [{ type: "paragraph", content: [{ type: "text", text: "Kol" }] }] },
        { type: "tableHeader", content: [{ type: "paragraph", content: [{ type: "text", text: "Val" }] }] },
      ]},
      { type: "tableRow", content: [
        { type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text: "A" }] }] },
        { type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text: "1" }] }] },
      ]}
    ]},
    { type: "codeBlock", attrs: { language: "rust" }, content: [{ type: "text", text: "fn main() {}" }] },
  ]
};

const mdFull = tiptapDocToMarkdown(JSON.stringify(doc), "", { includeAttachments: true });
if (!mdFull.includes("E = mc^2")) throw new Error("Missing math formula in MD export");
if (!mdFull.includes("A --> B")) throw new Error("Missing mermaid chart in MD export");
if (!mdFull.includes("Isi toggle") || !mdFull.includes("### Kiri")) throw new Error("Missing toggle/columns in MD");
if (!mdFull.includes("| Kol | Val |") || !mdFull.includes("fn main()")) throw new Error("Missing table/code in MD");

const mdStripped = tiptapDocToMarkdown(JSON.stringify(doc), "", { includeAttachments: false });
if (mdStripped.includes("fn main()")) throw new Error("includeAttachments:false should omit codeBlock");

const html = pageToHtml({
  id: "p1", workspaceId: "w1", parentId: null, kind: "doc",
  title: "Uji", icon: null, coverUrl: null, isFavorite: false,
  isTrashed: false, trashedAt: null, sortOrder: 0,
  contentJson: JSON.stringify(doc), plainText: "", createdAt: "", updatedAt: ""
});
if (html.includes("<script>alert(1)</script>")) throw new Error("Unescaped HTML in pageToHtml");
if (!html.includes("<table>") || !html.includes("<details open>")) throw new Error("Missing HTML AST nodes");

const localDate = getLocalDateString(new Date(2026, 11, 5, 0, 30, 0));
if (localDate !== "2026-12-05") throw new Error("Wrong local date: " + localDate);
console.log("EXPORT_AND_DATE_OK");
"""
    res = subprocess.run(
        [bun_exe, "-e", js_check],
        cwd=str(ROOT),
        env=env,
        capture_output=True,
        text=True,
    )
    assert res.returncode == 0, f"Bun eval failed: {res.stderr}\n{res.stdout}"
    assert "EXPORT_AND_DATE_OK" in res.stdout


def test_tahap2_editor_responsive_a11y_and_guards_playwright() -> None:
    port = _free_port()
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"
    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", str(port), "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        url = f"http://localhost:{port}"
        deadline = time.time() + 25
        ready = False
        while time.time() < deadline:
            try:
                with urllib.request.urlopen(url, timeout=1) as resp:
                    if resp.status == 200:
                        ready = True
                        break
            except Exception:
                time.sleep(0.4)
        assert ready, f"Vite dev server did not start on {url}"

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            # Start at 900x600 minimum window size (F-14)
            page = browser.new_page(viewport={"width": 900, "height": 600})
            errors: list[str] = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on(
                "console",
                lambda msg: errors.append(msg.text) if msg.type == "error" else None,
            )

            page.goto(url, wait_until="domcontentloaded", timeout=45000)
            page.get_by_test_id("workspace-sidebar").wait_for(state="visible", timeout=30000)

            # F-14: Titlebar no longer leaks SQLite WAL/FTS5 jargon; Inspector visible at 900x600
            badge_text = page.get_by_test_id("backend-health-badge").inner_text()
            assert "WAL" not in badge_text and "FTS5" not in badge_text, badge_text
            page.get_by_test_id("page-inspector-btn").click()
            rail = page.get_by_test_id("page-inspector-rail")
            rail.wait_for(state="visible", timeout=5000)
            rbox = rail.bounding_box()
            assert rbox and rbox["width"] >= 200 and rbox["x"] + rbox["width"] <= 905, rbox
            page.get_by_label("Tutup inspector").click()

            # F-13: Find-in-Page adds visual ProseMirror highlight decorations & works in Split-Pane
            editor = page.locator(".notme-prosemirror")
            editor.click()
            page.keyboard.press("End")
            page.keyboard.press("Enter")
            page.keyboard.type("KataKunciSorotVisual")
            page.keyboard.press("Control+f")
            page.get_by_test_id("find-in-page-input").fill("KataKunciSorotVisual")
            count_text = page.get_by_test_id("find-in-page-count").inner_text()
            ready_attr = page.get_by_test_id("find-in-page-bar").get_attribute("data-editor-ready")
            val_attr = page.get_by_test_id("find-in-page-input").input_value()
            assert count_text == "1/1", f"Expected 1/1, got {count_text}; ready={ready_attr}; val={val_attr}; html={editor.inner_html()}"
            page.locator(".notme-find-match-active").first.wait_for(state="visible", timeout=5000)
            page.keyboard.press("Escape")

            # Verify Split-Pane has Find button in compact pane too
            page.get_by_label("Split pane").click()
            right_pane = page.get_by_test_id("split-pane-right")
            right_pane.wait_for(state="visible", timeout=5000)
            assert right_pane.get_by_test_id("page-find-btn").is_visible()
            right_pane.get_by_test_id("split-pane-close").click()

            # F-15: Rapid double click on sidebar-new-page does not create duplicate pages cleanly
            before_pages = page.get_by_test_id("workspace-sidebar").get_by_text("Halaman Baru").count()
            page.get_by_test_id("sidebar-new-page").dblclick()
            page.wait_for_timeout(300)
            after_pages = page.get_by_test_id("workspace-sidebar").get_by_text("Halaman Baru").count()
            assert after_pages - before_pages == 1, f"Expected 1 new page on rapid dblclick, got {after_pages - before_pages}"

            # F-14 & F-16: TableView title not truncated by inline button + BoardView no nested interactive elements
            page.get_by_test_id("workspace-sidebar").get_by_text("Sprint Board").first.click()
            page.get_by_test_id("notme-database-view").wait_for(state="visible", timeout=5000)
            page.get_by_test_id("db-switch-board").click()
            board = page.get_by_test_id("db-view-board")
            board.wait_for(state="visible", timeout=5000)
            # Check no nested button inside role=button in BoardView
            nested_count = board.evaluate(
                "el => el.querySelectorAll('[role=\"button\"] button, button button').length"
            )
            assert nested_count == 0, f"F-16: Found {nested_count} nested interactive controls in BoardView"

            assert not errors, f"Browser errors found: {errors}"
            browser.close()
    finally:
        if os.name == "nt":
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        else:
            proc.terminate()
