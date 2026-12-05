import os
import re
import subprocess
import time
import urllib.request
from datetime import datetime
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def test_zero_bounce_and_security_optimizations() -> None:
    motion_text = (ROOT / "src" / "lib" / "motion.ts").read_text(encoding="utf-8")
    assert 'type: "spring"' not in motion_text, "Spring bounce transitions must be removed"

    for ui_file in (ROOT / "src" / "components" / "ui").glob("*.tsx"):
        content = ui_file.read_text(encoding="utf-8")
        assert "whileTap" not in content, f"Bounce whileTap found in {ui_file.name}"
        assert "whileHover" not in content, f"Bounce whileHover found in {ui_file.name}"
        assert 'type: "spring"' not in content, f"Spring transition found in {ui_file.name}"

    mermaid_text = (ROOT / "src" / "features" / "editor" / "nodes" / "MermaidView.tsx").read_text(
        encoding="utf-8"
    )
    assert 'securityLevel: "strict"' in mermaid_text
    assert "sanitizeMermaidSvg" in mermaid_text

    repo_text = (ROOT / "src-tauri" / "src" / "db" / "repository.rs").read_text(encoding="utf-8")
    assert "ESCAPE '\\\\'" in repo_text

    tokens_text = (ROOT / "src" / "styles" / "tokens.css").read_text(encoding="utf-8")
    assert "--notme-bg-glass: #ffffff;" in tokens_text
    assert "--notme-bg-glass: #1d2026;" in tokens_text

    globals_text = (ROOT / "src" / "styles" / "globals.css").read_text(encoding="utf-8")
    assert "backdrop-filter:" not in globals_text
    assert 'appearance: none;' in globals_text


def test_no_raw_native_controls_after_affine_port() -> None:
    forbidden_patterns = [
        r"<button[\s>]",
        r"<input[\s>]",
        r"<textarea[\s>]",
        r"<select[\s>]",
        r"<dialog[\s>]",
        r"\bwindow\.alert\s*\(",
        r"\bwindow\.confirm\s*\(",
    ]
    targets = [ROOT / "src" / "App.tsx", *sorted((ROOT / "src" / "features").rglob("*.tsx"))]
    violations: list[str] = []
    for path in targets:
        text = path.read_text(encoding="utf-8")
        for pat in forbidden_patterns:
            for match in re.finditer(pat, text):
                line_no = text[: match.start()].count("\n") + 1
                violations.append(f"{path.relative_to(ROOT)}:{line_no} matched {pat}")
    assert not violations, "Raw native HTML controls found:\n" + "\n".join(violations)


def test_affine_offline_features_playwright() -> None:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"

    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", "1431", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        url = "http://localhost:1431"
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
        assert ready, "Vite dev server did not start on http://localhost:1431"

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

            # 1. Document Info & Tags & Find in Page on Roadmap page
            page.get_by_test_id("page-inspector-btn").click()
            page.get_by_test_id("doc-info-panel").wait_for(state="visible", timeout=5000)
            page.get_by_test_id("add-tag-trigger").click()
            page.get_by_test_id("new-tag-input").fill("OfflineAFFiNE")
            page.get_by_test_id("new-tag-submit").click()
            page.get_by_test_id("page-tags-bar").get_by_text("OfflineAFFiNE").wait_for(
                state="visible", timeout=5000
            )
            page.keyboard.press("Escape")

            # Find in page
            page.get_by_test_id("page-find-btn").click()
            page.get_by_test_id("find-in-page-bar").wait_for(state="visible", timeout=5000)
            page.get_by_test_id("find-in-page-input").fill("local-first")
            page.get_by_test_id("find-in-page-count").wait_for(state="visible", timeout=5000)
            assert page.get_by_test_id("find-in-page-count").inner_text() == "1/1"
            page.keyboard.press("Escape")

            # 2. Daily Journal from Sidebar + rich Slash Menu (>= 25 AFFiNE commands)
            page.get_by_test_id("sidebar-journal-btn").click()
            today_title = datetime.now().strftime("%Y-%m-%d")
            page.get_by_test_id("workspace-sidebar").get_by_text(today_title).first.wait_for(
                state="visible", timeout=5000
            )
            editor = page.locator(".notme-prosemirror")
            editor.click()
            page.keyboard.press("End")
            page.keyboard.press("Enter")
            page.keyboard.type("/")
            slash_menu = page.get_by_test_id("slash-command-menu")
            slash_menu.wait_for(state="visible", timeout=5000)
            assert slash_menu.locator('[data-testid^="slash-item-"]').count() >= 25
            page.keyboard.press("Escape")

            # 3. Template Gallery
            page.get_by_test_id("sidebar-templates-btn").click()
            page.get_by_test_id("template-gallery-modal").wait_for(state="visible", timeout=5000)
            page.get_by_test_id("use-template-tpl-meeting-notes").click()
            page.get_by_test_id("workspace-sidebar").get_by_text("Notulen Rapat").first.wait_for(
                state="visible", timeout=5000
            )

            # 4. Smart Collections + Quick Peek Modal
            page.get_by_test_id("sidebar-collections-btn").click()
            page.get_by_test_id("collections-view").wait_for(state="visible", timeout=5000)
            page.get_by_test_id("collection-page-row").first.get_by_text("Peek").click()
            page.get_by_test_id("peek-page-modal").wait_for(state="visible", timeout=5000)
            page.keyboard.press("Escape")

            # 5. Infinite Canvas Mindmap Branch & Shape tools
            page.get_by_test_id("workspace-sidebar").get_by_text("Graph View").click()
            page.get_by_test_id("notme-knowledge-graph").wait_for(state="visible", timeout=10000)
            page.get_by_test_id("graph-mode-canvas").click()
            canvas = page.get_by_test_id("notme-infinite-canvas")
            canvas.wait_for(state="visible", timeout=10000)
            before_nodes = canvas.locator(".react-flow__node").count()
            canvas.get_by_test_id("canvas-add-shape-btn").click()
            canvas.get_by_test_id("canvas-add-mindmap-btn").click()
            assert canvas.locator(".react-flow__node").count() == before_nodes + 2

            assert not errors, f"Browser errors found: {errors}"
            browser.close()
    finally:
        subprocess.run(
            ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
