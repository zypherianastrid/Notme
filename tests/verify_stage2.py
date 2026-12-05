import os
import re
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def test_stage2_files_exist() -> None:
    required_files = [
        ROOT / "src" / "lib" / "motion.ts",
        ROOT / "src" / "components" / "ui" / "index.ts",
        ROOT / "src" / "components" / "ui" / "NotmeButton.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeInput.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeTextarea.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeSelect.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeCheckbox.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeSwitch.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeModal.tsx",
        ROOT / "src" / "components" / "ui" / "NotmePopover.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeDropdown.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeContextMenu.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeTooltip.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeScrollArea.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeTabs.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeBadge.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeToast.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeSkeleton.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeAccordion.tsx",
        ROOT / "src" / "components" / "ui" / "NotmeTitlebar.tsx",
    ]
    missing = [str(f.relative_to(ROOT)) for f in required_files if not f.exists()]
    assert not missing, f"Missing Stage 2 files: {missing}"


def test_no_raw_native_controls_in_pages_or_features() -> None:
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


def test_notme_ui_components_interactive_playwright() -> None:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"

    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", "1422", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        url = "http://localhost:1422/?demo=ui"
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
        assert ready, "Vite dev server did not start on http://localhost:1420"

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

            # 1. Custom Frameless Titlebar & Window Controls
            titlebar = page.get_by_test_id("notme-titlebar")
            titlebar.wait_for(state="visible", timeout=30000)
            assert titlebar.is_visible()
            box = titlebar.bounding_box()
            assert box is not None and 40 <= box["height"] <= 44
            for aria in ["Back", "Forward", "New tab", "Minimize", "Maximize", "Close"]:
                assert page.get_by_role("button", name=aria).is_visible()

            # Tab switching & adding tab in titlebar
            sprint_tab = page.get_by_role("tab", name="Sprint Board")
            sprint_tab.click()
            assert (
                sprint_tab.get_attribute("data-active") == "on"
                or sprint_tab.get_attribute("aria-selected") == "true"
            )

            page.get_by_role("button", name="New tab").click()
            assert page.get_by_test_id("titlebar-tab").count() >= 4

            # 2. Form controls: Input, Textarea, Checkbox, Switch, Select
            name_input = page.get_by_test_id("demo-input")
            name_input.fill("Notme Workspace")
            assert name_input.input_value() == "Notme Workspace"

            notes_area = page.get_by_test_id("demo-textarea")
            notes_area.fill("Catatan lokal ultra cepat.")
            assert notes_area.input_value() == "Catatan lokal ultra cepat."

            checkbox = page.get_by_test_id("demo-checkbox")
            initial_checked = checkbox.get_attribute("aria-checked")
            checkbox.click()
            assert checkbox.get_attribute("aria-checked") != initial_checked

            switch = page.get_by_test_id("demo-switch")
            initial_switch = switch.get_attribute("aria-checked")
            switch.click()
            assert switch.get_attribute("aria-checked") != initial_switch

            # Select
            page.get_by_test_id("demo-select-trigger").click()
            page.get_by_role("option", name="Teal").click()
            assert "Teal" in page.get_by_test_id("demo-select-trigger").inner_text()

            # 3. Popover & Dropdown & ContextMenu
            page.get_by_test_id("demo-popover-trigger").click()
            assert page.get_by_test_id("demo-popover-content").is_visible()
            page.keyboard.press("Escape")

            page.get_by_test_id("demo-dropdown-trigger").click()
            assert page.get_by_role("menuitem", name="Duplikat halaman").is_visible()
            page.get_by_role("menuitem", name="Duplikat halaman").click()

            page.get_by_test_id("demo-context-target").click(button="right")
            assert page.get_by_role("menuitem", name="Buka di panel baru").is_visible()
            page.keyboard.press("Escape")

            # 4. Modal open & close
            page.get_by_test_id("demo-modal-trigger").click()
            modal = page.get_by_role("dialog")
            assert modal.is_visible()
            page.keyboard.press("Escape")
            modal.wait_for(state="hidden", timeout=3000)

            # 5. Toast notification
            page.get_by_test_id("demo-toast-trigger").click()
            page.get_by_text("Tersimpan otomatis").wait_for(state="visible", timeout=5000)
            assert page.get_by_text("Tersimpan otomatis").is_visible()

            # 6. Tabs inside UI showcase + Dark mode toggle
            page.get_by_test_id("theme-toggle-btn").click()
            assert page.evaluate('document.documentElement.getAttribute("data-theme")') == "dark"

            assert not errors, f"Runtime console/page errors: {errors}"
            browser.close()
    finally:
        if os.name == "nt":
            subprocess.run(["taskkill", "/F", "/T", "/PID", str(proc.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        else:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
