import os
import re
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def test_stage5_files_exist() -> None:
    required_files = [
        ROOT / "src" / "features" / "editor" / "NotmeEditor.tsx",
        ROOT / "src" / "features" / "editor" / "SlashCommandMenu.tsx",
        ROOT / "src" / "features" / "editor" / "WikiLinkMenu.tsx",
        ROOT / "src" / "features" / "editor" / "FloatingToolbar.tsx",
        ROOT / "src" / "features" / "editor" / "PageInspectorRail.tsx",
        ROOT / "src" / "features" / "editor" / "extensions" / "CalloutNode.ts",
        ROOT / "src" / "features" / "editor" / "extensions" / "ToggleNode.ts",
        ROOT / "src" / "features" / "editor" / "extensions" / "MathNode.ts",
        ROOT / "src" / "features" / "editor" / "extensions" / "MermaidNode.ts",
        ROOT / "src" / "features" / "editor" / "extensions" / "CodeBlockNode.ts",
        ROOT / "src" / "features" / "editor" / "extensions" / "WikiLinkNode.ts",
    ]
    missing = [str(f.relative_to(ROOT)) for f in required_files if not f.exists()]
    assert not missing, f"Missing Stage 5 files: {missing}"


def test_no_raw_native_controls_in_stage5_features() -> None:
    forbidden_patterns = [
        r"<button[\s>]",
        r"<input[\s>]",
        r"<textarea[\s>]",
        r"<select[\s>]",
        r"<dialog[\s>]",
        r"\bwindow\.alert\s*\(",
        r"\bwindow\.confirm\s*\(",
    ]
    targets = [ROOT / "src" / "App.tsx"]
    features_dir = ROOT / "src" / "features"
    if features_dir.exists():
        targets.extend(features_dir.rglob("*.tsx"))
    violations: list[str] = []
    for path in targets:
        if not path.exists():
            continue
        text = path.read_text(encoding="utf-8")
        for pat in forbidden_patterns:
            if re.search(pat, text):
                violations.append(f"{path.relative_to(ROOT)} matched {pat}")
    assert not violations, f"Forbidden raw HTML elements found: {violations}"


def test_tiptap_editor_slash_backlinks_math_code_autosave_playwright() -> None:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"

    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", "1425", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        url = "http://localhost:1425"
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
        assert ready, "Vite dev server did not start on http://localhost:1425"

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
            editor = page.get_by_test_id("notme-tiptap-editor")
            editor.wait_for(state="visible", timeout=30000)

            # 1. Focus editor and trigger Slash Command Menu ("/")
            prose = editor.locator(".ProseMirror")
            prose.click()
            page.keyboard.press("End")
            page.keyboard.press("Enter")
            page.keyboard.type("/cal")
            slash_menu = page.get_by_test_id("slash-command-menu")
            slash_menu.wait_for(state="visible", timeout=5000)
            page.get_by_test_id("slash-item-callout").click()
            editor.get_by_test_id("block-callout").first.wait_for(state="visible", timeout=5000)

            # 2. Insert Heading 1 via slash command and verify Document Outline updates
            page.keyboard.press("Escape")
            prose.click()
            page.keyboard.press("Control+End")
            page.keyboard.press("Enter")
            page.keyboard.type("/h1")
            slash_menu.wait_for(state="visible", timeout=5000)
            page.get_by_test_id("slash-item-heading1").click()
            page.keyboard.type("Arsitektur Lokal")
            page.get_by_test_id("page-inspector-btn").click()
            outline = page.get_by_test_id("document-outline")
            outline.get_by_text("Arsitektur Lokal").wait_for(state="visible", timeout=5000)

            # 3. Insert Math (LaTeX) block via slash command
            prose.click()
            page.keyboard.press("Control+End")
            page.keyboard.press("Enter")
            page.keyboard.type("/math")
            slash_menu.wait_for(state="visible", timeout=5000)
            page.get_by_test_id("slash-item-math").click()
            editor.get_by_test_id("block-math").first.wait_for(state="visible", timeout=5000)

            # 4. Trigger [[Backlinks]] autocomplete and link a page
            prose.click()
            page.keyboard.press("Control+End")
            page.keyboard.press("Enter")
            page.keyboard.type("[[Des")
            wikilink_menu = page.get_by_test_id("wikilink-menu")
            wikilink_menu.wait_for(state="visible", timeout=5000)
            wikilink_menu.get_by_text("Design System").first.click()
            editor.get_by_test_id("wikilink-chip").first.wait_for(state="visible", timeout=5000)

            # 5. Verify Backlinks panel is rendered and auto-save indicator settles
            assert page.get_by_test_id("backlinks-panel").is_visible()
            page.wait_for_timeout(700)
            assert "Tersimpan" in page.get_by_test_id("autosave-status").inner_text()

            assert not errors, f"Runtime console/page errors: {errors}"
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
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
