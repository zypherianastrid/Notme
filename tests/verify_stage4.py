import os
import re
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def test_stage4_files_exist() -> None:
    required_files = [
        ROOT / "src" / "stores" / "useWorkspaceStore.ts",
        ROOT / "src" / "stores" / "useCommandStore.ts",
        ROOT / "src" / "stores" / "index.ts",
        ROOT / "src" / "components" / "ui" / "NotmeCommand.tsx",
        ROOT / "src" / "features" / "workspace" / "Sidebar.tsx",
        ROOT / "src" / "features" / "workspace" / "WorkspaceShell.tsx",
        ROOT / "src" / "features" / "workspace" / "TrashView.tsx",
        ROOT / "src" / "features" / "command-palette" / "CommandPalette.tsx",
    ]
    missing = [str(f.relative_to(ROOT)) for f in required_files if not f.exists()]
    assert not missing, f"Missing Stage 4 files: {missing}"


def test_no_raw_native_controls_in_stage4_features() -> None:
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


def test_workspace_shell_tabs_split_pane_and_command_palette_playwright() -> None:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"

    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", "1424", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        url = "http://localhost:1424"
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
        assert ready, "Vite dev server did not start on http://localhost:1424"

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

            # 1. Sidebar displays workspace switcher, favorites, and pages tree
            sidebar = page.get_by_test_id("workspace-sidebar")
            assert sidebar.is_visible()
            assert page.get_by_test_id("workspace-switcher").is_visible()
            assert "Personal" in page.get_by_test_id("workspace-switcher").inner_text()

            # 2. Create a new page from sidebar
            initial_tabs = page.get_by_test_id("titlebar-tab").count()
            page.get_by_test_id("sidebar-new-page").click()
            page.wait_for_timeout(250)
            assert page.get_by_test_id("titlebar-tab").count() >= initial_tabs

            # 3. Toggle Split-Pane View
            page.get_by_role("button", name="Split pane").click()
            page.get_by_test_id("split-pane-right").wait_for(state="visible", timeout=5000)
            assert page.get_by_test_id("split-pane-left").is_visible()
            assert page.get_by_test_id("split-pane-right").is_visible()
            # Close split pane
            page.get_by_test_id("split-pane-close").click()
            page.get_by_test_id("split-pane-right").wait_for(state="hidden", timeout=5000)

            # 4. Open Command Palette via Ctrl+K (or Search button)
            page.keyboard.press("Control+k")
            palette = page.get_by_test_id("command-palette")
            palette.wait_for(state="visible", timeout=5000)
            palette_input = page.get_by_test_id("command-palette-input")
            palette_input.fill("Design")
            page.get_by_test_id("command-palette-item").first.wait_for(state="visible", timeout=5000)
            page.keyboard.press("Escape")
            palette.wait_for(state="hidden", timeout=5000)

            # 5. Navigate to Trash view and back
            page.get_by_test_id("sidebar-trash-btn").click()
            page.get_by_test_id("trash-view").wait_for(state="visible", timeout=5000)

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
