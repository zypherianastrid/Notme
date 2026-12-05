import os
import re
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def test_stage6_files_exist() -> None:
    required_files = [
        ROOT / "src" / "features" / "database" / "databaseEngine.ts",
        ROOT / "src" / "features" / "database" / "DatabaseView.tsx",
        ROOT / "src" / "features" / "database" / "PropertyEditorModal.tsx",
        ROOT / "src" / "features" / "database" / "views" / "TableView.tsx",
        ROOT / "src" / "features" / "database" / "views" / "BoardView.tsx",
        ROOT / "src" / "features" / "database" / "views" / "CalendarView.tsx",
        ROOT / "src" / "features" / "database" / "views" / "GalleryView.tsx",
        ROOT / "src" / "features" / "database" / "views" / "TimelineView.tsx",
        ROOT / "src" / "features" / "database" / "views" / "ChartView.tsx",
    ]
    missing = [str(f.relative_to(ROOT)) for f in required_files if not f.exists()]
    assert not missing, f"Missing Stage 6 files: {missing}"


def test_no_raw_native_controls_in_stage6_features() -> None:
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


def test_relational_database_multi_view_and_property_editor_playwright() -> None:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"

    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", "1426", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        url = "http://localhost:1426"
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
        assert ready, "Vite dev server did not start on http://localhost:1426"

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

            # 1. Navigate to Sprint Board database page
            page.get_by_test_id("workspace-sidebar").get_by_text("Sprint Board").first.click()
            db_root = page.get_by_test_id("notme-database-view")
            db_root.wait_for(state="visible", timeout=10000)

            # 2. Verify Table View renders seeded rows & add a new row
            table_view = page.get_by_test_id("db-view-table")
            table_view.wait_for(state="visible", timeout=5000)
            assert table_view.locator("input[value='Block editor engine']").is_visible()
            initial_rows = page.get_by_test_id("db-table-row").count()
            page.get_by_test_id("db-new-row-btn").click()
            page.wait_for_timeout(200)
            assert page.get_by_test_id("db-table-row").count() == initial_rows + 1

            # 3. Switch to Board (Kanban) View
            page.get_by_test_id("db-switch-board").click()
            page.get_by_test_id("db-view-board").wait_for(state="visible", timeout=5000)
            assert "Backlog" in page.get_by_test_id("db-view-board").inner_text()

            # 4. Switch to Calendar View
            page.get_by_test_id("db-switch-calendar").click()
            page.get_by_test_id("db-view-calendar").wait_for(state="visible", timeout=5000)

            # 5. Switch to Gallery View
            page.get_by_test_id("db-switch-gallery").click()
            page.get_by_test_id("db-view-gallery").wait_for(state="visible", timeout=5000)

            # 6. Switch to Timeline View
            page.get_by_test_id("db-switch-timeline").click()
            page.get_by_test_id("db-view-timeline").wait_for(state="visible", timeout=5000)

            # 7. Switch to Chart View
            page.get_by_test_id("db-switch-chart").click()
            page.get_by_test_id("db-view-chart").wait_for(state="visible", timeout=5000)
            assert "Total tugas" in page.get_by_test_id("db-view-chart").inner_text()

            # 8. Open Property Editor & verify Formula preview
            page.get_by_test_id("db-open-prop-editor").click()
            page.get_by_test_id("db-add-prop-btn").click()
            prop_modal = page.get_by_role("dialog")
            prop_modal.wait_for(state="visible", timeout=5000)
            prop_modal.get_by_text("Formula").first.click()
            assert "Pratinjau baris 1" in prop_modal.inner_text()
            page.keyboard.press("Escape")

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
