import os
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def test_tahap4a_code_splitting_asset_gc_and_dark_gallery_contracts() -> None:
    shell_ts = (ROOT / "src" / "features" / "workspace" / "WorkspaceShell.tsx").read_text(encoding="utf-8")
    assert "import { ExportImportModal }" not in shell_ts
    assert "import { TemplateGalleryModal }" not in shell_ts
    assert "ExportImportModal" in shell_ts and "TemplateGalleryModal" in shell_ts
    assert "setting-purge-assets" in shell_ts

    pageview_ts = (ROOT / "src" / "features" / "workspace" / "PageView.tsx").read_text(encoding="utf-8")
    assert "import { DatabaseView }" not in pageview_ts
    assert "import { VersionHistoryModal }" not in pageview_ts
    assert "lazy(" in pageview_ts

    dbview_ts = (ROOT / "src" / "features" / "database" / "DatabaseView.tsx").read_text(encoding="utf-8")
    assert "import { ChartView }" not in dbview_ts
    assert "lazy(" in dbview_ts

    gallery_ts = (ROOT / "src" / "features" / "database" / "views" / "GalleryView.tsx").read_text(encoding="utf-8")
    for hardcoded_light_hex in ["#EEEDFD", "#FEF3C7", "#E6F4EA", "#3B4048"]:
        assert hardcoded_light_hex not in gallery_ts, f"GalleryView still has hardcoded light hex {hardcoded_light_hex}"

    repo_rs = (ROOT / "src-tauri" / "src" / "db" / "repository.rs").read_text(encoding="utf-8")
    assert "pub fn purge_orphan_assets(" in repo_rs
    assert "perf_benchmark_1000_pages_fts5_and_update" in repo_rs

    cmds_rs = (ROOT / "src-tauri" / "src" / "commands" / "mod.rs").read_text(encoding="utf-8")
    assert "pub async fn purge_orphan_assets(" in cmds_rs
    lib_rs = (ROOT / "src-tauri" / "src" / "lib.rs").read_text(encoding="utf-8")
    assert "commands::purge_orphan_assets" in lib_rs

    api_ts = (ROOT / "src" / "lib" / "tauri-api.ts").read_text(encoding="utf-8")
    assert "purgeOrphanAssets" in api_ts


def test_tahap4a_lazy_modals_and_dark_gallery_playwright() -> None:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"

    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", "1434", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        url = "http://localhost:1434"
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
        assert ready, "Vite dev server did not start on http://localhost:1434"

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

            # Switch to dark mode & check GalleryView lazy database + ChartView lazy chunk
            page.keyboard.press("Control+k")
            cmd_input = page.locator("[cmdk-input]")
            cmd_input.wait_for(state="visible", timeout=5000)
            cmd_input.fill("Mode Gelap")
            page.get_by_text("Ganti ke Mode Gelap").first.click()

            page.get_by_test_id("workspace-sidebar").get_by_text("Sprint Board").first.click()
            page.get_by_test_id("db-switch-gallery").click()
            page.get_by_test_id("db-view-gallery").wait_for(state="visible", timeout=10000)
            assert page.get_by_test_id("gallery-card").count() >= 1

            page.get_by_test_id("db-switch-chart").click()
            page.get_by_test_id("db-view-chart").wait_for(state="visible", timeout=10000)

            # Open Product Roadmap -> lazy VersionHistoryModal & ExportImportModal
            page.get_by_test_id("workspace-sidebar").get_by_text("Product Roadmap").first.click()
            page.get_by_test_id("page-versions-btn").click()
            page.get_by_test_id("version-history-modal").wait_for(state="visible", timeout=10000)
            page.keyboard.press("Escape")

            page.get_by_test_id("page-export-btn").click()
            page.get_by_test_id("export-import-modal").wait_for(state="visible", timeout=10000)
            page.keyboard.press("Escape")

            # Settings Data & Ekspor -> purge orphan assets button
            page.get_by_test_id("sidebar-settings-btn").click()
            page.get_by_role("button", name="Data & Ekspor").click()
            page.get_by_test_id("setting-purge-assets").click()
            page.wait_for_timeout(200)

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
