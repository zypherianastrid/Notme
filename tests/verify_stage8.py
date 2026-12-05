import os
import re
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def test_stage8_files_exist() -> None:
    required_files = [
        ROOT / "src" / "lib" / "export-import.ts",
        ROOT / "src" / "components" / "ui" / "NotmeFilePicker.tsx",
        ROOT / "src" / "features" / "versions" / "VersionHistoryModal.tsx",
        ROOT / "src" / "features" / "export" / "ExportImportModal.tsx",
    ]
    missing = [str(f.relative_to(ROOT)) for f in required_files if not f.exists()]
    assert not missing, f"Missing Stage 8 files: {missing}"


def test_no_raw_native_controls_across_entire_app() -> None:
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


def test_version_history_and_import_export_playwright() -> None:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"

    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", "1428", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        url = "http://localhost:1428"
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
        assert ready, "Vite dev server did not start on http://localhost:1428"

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

            # 1. Open Version History modal from PageView header
            page.get_by_test_id("page-versions-btn").click()
            versions_modal = page.get_by_test_id("version-history-modal")
            versions_modal.wait_for(state="visible", timeout=5000)

            # Create a manual snapshot, edit editor text, then restore snapshot
            versions_modal.get_by_test_id("create-snapshot-btn").click()
            page.wait_for_timeout(250)
            assert versions_modal.get_by_test_id("snapshot-item").count() >= 1

            # Restore the selected snapshot
            versions_modal.get_by_test_id("restore-snapshot-btn").click()
            versions_modal.wait_for(state="hidden", timeout=5000)

            # 2. Open Export & Import modal from PageView header
            page.get_by_test_id("page-export-btn").click()
            export_modal = page.get_by_test_id("export-import-modal")
            export_modal.wait_for(state="visible", timeout=5000)

            # Select JSON Backup format and trigger export
            export_modal.get_by_test_id("export-format-json").click()
            with page.expect_download(timeout=5000) as download_info:
                export_modal.get_by_test_id("export-now-btn").click()
            download = download_info.value
            assert download.suggested_filename.endswith(".json"), download.suggested_filename

            # Import a Markdown file using NotmeFilePicker
            import_input = export_modal.locator('input[type="file"]')
            import_input.set_input_files(
                [
                    {
                        "name": "Catatan Impor Stage 8.md",
                        "mimeType": "text/markdown",
                        "buffer": b"# Catatan Impor Stage 8\n\nKonten hasil impor markdown bersih.",
                    }
                ]
            )
            page.wait_for_timeout(400)
            export_modal.wait_for(state="hidden", timeout=5000)

            # Verify imported page is open and visible in sidebar
            page.get_by_test_id("workspace-sidebar").get_by_text("Catatan Impor Stage 8").wait_for(
                state="visible", timeout=5000
            )
            assert page.locator(".notme-prosemirror").inner_text().find("Konten hasil impor markdown bersih.") != -1

            assert not errors, f"Browser errors found: {errors}"
            browser.close()
    finally:
        subprocess.run(
            ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
