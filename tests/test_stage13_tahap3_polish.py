import json
import os
import re
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def _run_bun_eval(script: str) -> str:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"
    proc = subprocess.run(
        [bun_exe, "-e", script],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=30,
    )
    assert proc.returncode == 0, f"bun -e failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
    return proc.stdout.strip()


def test_tahap3_static_bundle_docs_ci_and_rust_contracts() -> None:
    # 1. F-19: buildLineDiff uses LCS (handles duplicate lines and reordering accurately)
    out = _run_bun_eval(
        """
        import { buildLineDiff } from './src/features/versions/diff.ts';
        const dupDiff = buildLineDiff("- A\\n- A\\n- B", "- A\\n- B");
        const removedCount = dupDiff.filter((d) => d.kind === "removed" && d.text === "- A").length;
        const sameACount = dupDiff.filter((d) => d.kind === "same" && d.text === "- A").length;
        if (removedCount !== 1 || sameACount !== 1) {
          throw new Error("Duplicate line diff failed: " + JSON.stringify(dupDiff));
        }
        const reorderDiff = buildLineDiff("X\\nY\\nZ", "Z\\nX\\nY");
        const hasChange = reorderDiff.some((d) => d.kind === "added" || d.kind === "removed");
        if (!hasChange) {
          throw new Error("Reordered lines should not all be same: " + JSON.stringify(reorderDiff));
        }
        console.log("DIFF_OK");
        """
    )
    assert out.endswith("DIFF_OK")

    # 2. F-19: evaluateFormula supports boolean checkboxes, comparisons, logical ops, nested calls
    out_formula = _run_bun_eval(
        """
        import { evaluateFormula, getDefaultSprintSchema } from './src/features/database/databaseEngine.ts';
        const props = getDefaultSprintSchema();
        const rowDone = { done: true, status: "Selesai", estimate: 8 };
        const rowTodo = { done: false, status: "Backlog", estimate: 3 };
        if (evaluateFormula('if(prop("Done"), 10, 0)', rowDone, props) !== 10) {
          throw new Error("Boolean true if failed");
        }
        if (evaluateFormula('if(prop("Done"), "Ya", "Tidak")', rowTodo, props) !== "Tidak") {
          throw new Error("Boolean false if failed");
        }
        if (evaluateFormula('if(prop("Status") == "Selesai", 100, 0)', rowDone, props) !== 100) {
          throw new Error("String == failed");
        }
        if (evaluateFormula('if(prop("Estimate") >= 5 && !prop("Done"), 1, 0)', { ...rowDone, done: false }, props) !== 1) {
          throw new Error("Comparison && ! failed");
        }
        if (evaluateFormula('round(sum(prop("Estimate"), 2.6))', rowDone, props) !== 11) {
          throw new Error("Nested round(sum()) failed");
        }
        console.log("FORMULA_OK");
        """
    )
    assert out_formula.endswith("FORMULA_OK")

    # 3. F-18: Lazy-loaded DesignSystemShowcase, centralized toPageSummary, no 350ms blocks spam, no dup CSS
    app_ts = (ROOT / "src" / "App.tsx").read_text(encoding="utf-8")
    assert "lazy(" in app_ts and "DesignSystemShowcase" in app_ts
    assert "import { DesignSystemShowcase }" not in app_ts, "DesignSystemShowcase should be lazy-loaded"

    tauri_api_ts = (ROOT / "src" / "lib" / "tauri-api.ts").read_text(encoding="utf-8")
    assert "export function toPageSummary(" in tauri_api_ts

    editor_ts = (ROOT / "src" / "features" / "editor" / "NotmeEditor.tsx").read_text(encoding="utf-8")
    assert "replacePageBlocks" not in editor_ts, "NotmeEditor hot auto-save should not spam write-only blocks table"

    css_text = (ROOT / "src" / "styles" / "globals.css").read_text(encoding="utf-8")
    assert len(re.findall(r'\.notme-prosemirror ul\[data-type="taskList"\] li > div\s*\{', css_text)) == 1

    # 4. F-17: Legal docs, CI workflow, Tauri log plugin, Titlebar isMaximized sync
    for doc_rel in ["LICENSE", "CHANGELOG.md", "THIRD_PARTY_NOTICES.md", ".github/workflows/ci.yml"]:
        doc_path = ROOT / doc_rel
        assert doc_path.exists(), f"Missing {doc_rel}"
        assert len(doc_path.read_text(encoding="utf-8").strip()) > 50, f"Empty {doc_rel}"

    cargo_toml = (ROOT / "src-tauri" / "Cargo.toml").read_text(encoding="utf-8")
    assert "tauri-plugin-log" in cargo_toml
    lib_rs = (ROOT / "src-tauri" / "src" / "lib.rs").read_text(encoding="utf-8")
    assert "tauri_plugin_log" in lib_rs
    assert "get_log_dir" in lib_rs and "open_log_dir" in lib_rs
    caps = (ROOT / "src-tauri" / "capabilities" / "default.json").read_text(encoding="utf-8")
    assert "log:default" in caps

    titlebar_ts = (ROOT / "src" / "components" / "ui" / "NotmeTitlebar.tsx").read_text(encoding="utf-8")
    assert "isMaximized" in titlebar_ts and "onResized" in titlebar_ts


def test_tahap3_chart_kpi_palette_debounce_and_settings_playwright() -> None:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"

    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", "1433", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        url = "http://localhost:1433"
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
        assert ready, "Vite dev server did not start on http://localhost:1433"

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 800})
            errors: list[str] = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on(
                "console",
                lambda msg: errors.append(msg.text) if msg.type == "error" else None,
            )

            # 1. Verify ?demo=ui still works cleanly via React.lazy + Suspense
            page.goto(f"{url}/?demo=ui", wait_until="domcontentloaded", timeout=45000)
            page.get_by_test_id("notme-stage1-boot").wait_for(state="visible", timeout=20000)

            # 2. Load main workspace
            page.goto(url, wait_until="domcontentloaded", timeout=45000)
            page.get_by_test_id("workspace-sidebar").wait_for(state="visible", timeout=30000)

            # 3. F-19: CommandPalette debounced search still finds pages smoothly
            page.keyboard.press("Control+k")
            cmd_input = page.locator("[cmdk-input]")
            cmd_input.wait_for(state="visible", timeout=5000)
            cmd_input.type("local-first", delay=10)
            page.wait_for_timeout(250)
            page.get_by_text("Product Roadmap").first.wait_for(state="visible", timeout=5000)
            page.keyboard.press("Escape")

            # 4. F-19: Dynamic ChartView KPIs respond to changing Group property
            page.get_by_test_id("workspace-sidebar").get_by_text("Sprint Board").first.click()
            page.get_by_test_id("db-switch-chart").click()
            chart = page.get_by_test_id("db-view-chart")
            chart.wait_for(state="visible", timeout=5000)
            assert "Total tugas" in chart.inner_text()
            # Change grouping to Prioritas and verify KPI card updates dynamically
            page.get_by_test_id("chart-group-select").click()
            page.get_by_role("option", name="Prioritas").click()
            page.wait_for_timeout(150)
            chart_text = chart.inner_text()
            assert "Prioritas" in chart_text and "Tinggi" in chart_text, f"Expected dynamic Prioritas KPIs, got:\n{chart_text}"

            # 5. F-17: Settings Data & Ekspor tab shows log folder action
            page.get_by_test_id("sidebar-settings-btn").click()
            page.get_by_role("button", name="Data & Ekspor").click()
            page.get_by_test_id("setting-open-logs").wait_for(state="visible", timeout=5000)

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
