import json
import os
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


def test_f05_f08_f09_security_offline_and_bundle_config() -> None:
    index_html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert "fonts.googleapis.com" not in index_html, "External Google Fonts link violates offline-first & privacy"
    assert "fonts.gstatic.com" not in index_html

    tauri_conf = json.loads((ROOT / "src-tauri" / "tauri.conf.json").read_text(encoding="utf-8"))
    csp = tauri_conf.get("app", {}).get("security", {}).get("csp")
    assert isinstance(csp, str) and len(csp) > 20, "Tauri CSP must be strictly configured (not null)"
    assert "unsafe-eval" not in csp

    mermaid_view = (ROOT / "src" / "features" / "editor" / "nodes" / "MermaidView.tsx").read_text(encoding="utf-8")
    assert "dompurify" in mermaid_view.lower(), "MermaidView must sanitize SVG via DOMPurify"

    code_block_view = (ROOT / "src" / "features" / "editor" / "nodes" / "CodeBlockView.tsx").read_text(encoding="utf-8")
    assert "shiki/core" in code_block_view, "CodeBlockView must use shiki/core to avoid bundling 200+ grammars"

    stage10 = (ROOT / "tests" / "verify_stage10_notion_parity.py").read_text(encoding="utf-8")
    assert "282a01a2-a6c3-49bb-bb75-38963132125f" not in stage10, "Hardcoded machine path must be removed"


def test_tahap1_data_integrity_persistence_and_security_playwright() -> None:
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
            page = browser.new_page(viewport={"width": 1280, "height": 800})
            errors: list[str] = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on(
                "console",
                lambda msg: errors.append(msg.text) if msg.type == "error" else None,
            )

            page.goto(url, wait_until="domcontentloaded", timeout=45000)
            page.get_by_test_id("workspace-sidebar").wait_for(state="visible", timeout=30000)

            # F-01: Immediate page switch within <100ms after typing must flush pending auto-save
            editor = page.locator(".notme-prosemirror")
            editor.click()
            page.keyboard.press("End")
            page.keyboard.press("Enter")
            sentinel = "KALIMAT_FLUSH_HARUS_TERSIMPAN_991"
            page.keyboard.type(sentinel)
            # Switch immediately without waiting 350ms
            page.get_by_test_id("workspace-sidebar").get_by_text("Design System").first.click()
            page.wait_for_timeout(150)
            page.get_by_test_id("workspace-sidebar").get_by_text("Product Roadmap Q1").first.click()
            page.wait_for_timeout(200)
            assert sentinel in page.locator(".notme-prosemirror").inner_text(), "F-01: Auto-save lost data on quick page switch"

            # F-03: Creating a blank database via Quick Start must NOT inject dummy rows (Rina/Dika/Sari)
            page.get_by_test_id("sidebar-new-page").click()
            page.get_by_test_id("quick-start-bar").wait_for(state="visible", timeout=5000)
            page.get_by_test_id("quick-database").click()
            page.get_by_test_id("notme-database-view").wait_for(state="visible", timeout=5000)
            assert page.get_by_test_id("db-table-row").count() == 0, "F-03: New database must not seed dummy rows"
            # Database page must still expose page header actions (Favorite & Trash)
            assert page.get_by_label("Favorit").is_visible(), "F-03: Database page must expose Favorite action"

            # F-04: Theme / Font / Scale preferences must survive page reload
            page.get_by_test_id("sidebar-settings-btn").click()
            page.get_by_text("Gelap", exact=True).first.click()
            page.get_by_text("Tipografi", exact=True).first.click()
            page.get_by_test_id("setting-font-serif").click()
            page.get_by_test_id("setting-scale-110").click()
            page.keyboard.press("Escape")
            page.wait_for_timeout(150)

            page.reload(wait_until="domcontentloaded", timeout=30000)
            page.get_by_test_id("workspace-sidebar").wait_for(state="visible", timeout=20000)
            theme_after_reload = page.evaluate("document.documentElement.getAttribute('data-theme')")
            assert theme_after_reload == "dark", f"F-04: Theme lost after reload: {theme_after_reload}"

            # F-06: Timeline shift maju 1 hari must shift BOTH startDate (bar left%) and dueDate atomically
            page.get_by_test_id("workspace-sidebar").get_by_text("Sprint Board").first.click()
            page.get_by_test_id("notme-database-view").wait_for(state="visible", timeout=5000)
            page.get_by_test_id("db-switch-timeline").click()
            page.get_by_test_id("db-view-timeline").wait_for(state="visible", timeout=5000)
            bar = page.get_by_test_id("db-view-timeline").locator("button[style*='left:']").first
            before_left = bar.evaluate("el => el.style.left")
            bar.click()
            row_modal = page.get_by_test_id("db-row-modal")
            row_modal.wait_for(state="visible", timeout=5000)
            before_due = row_modal.locator("input[type='date']").first.input_value()
            page.keyboard.press("Escape")
            row_modal.wait_for(state="hidden", timeout=5000)

            row_title = page.get_by_test_id("db-view-timeline").get_by_text("Block editor engine").first
            row_title.hover()
            shift_btn = page.get_by_test_id("db-view-timeline").get_by_label("Geser maju 1 hari").first
            shift_btn.wait_for(state="visible", timeout=5000)
            shift_btn.click()
            page.wait_for_timeout(300)
            after_left = bar.evaluate("el => el.style.left")
            bar.click()
            row_modal.wait_for(state="visible", timeout=5000)
            after_due = row_modal.locator("input[type='date']").first.input_value()
            assert after_due != before_due, f"F-06: dueDate did not shift: {before_due} -> {after_due} (left: {before_left} -> {after_left})"
            assert after_left != before_left, f"F-06: startDate (bar left%) did not shift: {before_left} -> {after_left} (due: {before_due} -> {after_due})"
            page.keyboard.press("Escape")
            row_modal.wait_for(state="hidden", timeout=5000)

            # F-02 & F-04: Knowledge Graph & Canvas load cleanly without console errors
            page.get_by_test_id("workspace-sidebar").get_by_text("Graph View", exact=True).click()
            page.get_by_test_id("notme-knowledge-graph").wait_for(state="visible", timeout=25000)
            page.get_by_test_id("graph-mode-canvas").click()
            page.get_by_test_id("notme-infinite-canvas").wait_for(state="visible", timeout=10000)
            page.get_by_test_id("workspace-sidebar").get_by_text("Product Roadmap Q1").first.click()
            page.wait_for_timeout(200)

            # F-07: Trashing currently open active page must exit that page cleanly & Trash bulk delete requires confirmation
            page.get_by_test_id("workspace-sidebar").get_by_text("Design System").first.click()
            page.wait_for_timeout(200)
            page.get_by_test_id("page-more-btn").click()
            page.get_by_text("Hapus ke Sampah", exact=True).click()
            page.wait_for_timeout(200)
            # Active sidebar item should no longer list Design System
            sidebar_texts = page.get_by_test_id("workspace-sidebar").inner_text()
            assert "Design System" not in sidebar_texts, f"F-07: Design System remained in sidebar after trash: {sidebar_texts}"

            page.get_by_test_id("sidebar-trash-btn").click()
            trash_view = page.get_by_test_id("trash-view")
            trash_view.wait_for(state="visible", timeout=5000)
            assert "Design System" in trash_view.inner_text(), "F-07: Trashed page should appear in Trash view"
            trash_view.locator("[role='checkbox']").first.click()
            trash_view.get_by_role("button", name="Hapus permanen").click()
            page.get_by_test_id("trash-confirm-delete-modal").wait_for(state="visible", timeout=5000)
            page.keyboard.press("Escape")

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
