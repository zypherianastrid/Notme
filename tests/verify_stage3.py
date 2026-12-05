import os
import re
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def test_stage3_rust_and_ts_files_exist() -> None:
    required_files = [
        ROOT / "src-tauri" / "src" / "db" / "mod.rs",
        ROOT / "src-tauri" / "src" / "db" / "pool.rs",
        ROOT / "src-tauri" / "src" / "db" / "migrations.rs",
        ROOT / "src-tauri" / "src" / "db" / "repository.rs",
        ROOT / "src-tauri" / "src" / "models" / "mod.rs",
        ROOT / "src-tauri" / "src" / "commands" / "mod.rs",
        ROOT / "src" / "lib" / "tauri-api.ts",
    ]
    missing = [str(f.relative_to(ROOT)) for f in required_files if not f.exists()]
    assert not missing, f"Missing Stage 3 files: {missing}"


def test_sql_schema_defines_all_required_tables_and_fts5() -> None:
    migrations_path = ROOT / "src-tauri" / "src" / "db" / "migrations.rs"
    assert migrations_path.exists()
    sql = migrations_path.read_text(encoding="utf-8")
    required_tables = [
        "workspaces",
        "pages",
        "blocks",
        "links",
        "databases",
        "database_rows",
        "snapshots",
        "tags",
        "page_tags",
        "search_index",
        "fts5",
    ]
    missing = [t for t in required_tables if t not in sql]
    assert not missing, f"Missing SQLite tables/FTS5 in migrations.rs: {missing}"


def test_tauri_api_ts_exports_all_ipc_bindings() -> None:
    api_path = ROOT / "src" / "lib" / "tauri-api.ts"
    assert api_path.exists()
    content = api_path.read_text(encoding="utf-8")
    required_symbols = [
        "export interface Workspace",
        "export interface Page",
        "export interface Block",
        "export interface PageLink",
        "export interface BacklinkInfo",
        "export interface DatabaseDef",
        "export interface DatabaseRow",
        "export interface Snapshot",
        "export interface Tag",
        "export interface SearchHit",
        "export const tauriApi",
        "listWorkspaces",
        "createWorkspace",
        "listPages",
        "createPage",
        "updatePage",
        "replacePageBlocks",
        "syncPageLinks",
        "getBacklinks",
        "createDatabase",
        "upsertDatabaseRow",
        "createSnapshot",
        "restoreSnapshot",
        "searchWorkspace",
    ]
    missing = [s for s in required_symbols if s not in content]
    assert not missing, f"Missing TypeScript IPC symbols in tauri-api.ts: {missing}"


def test_no_raw_native_controls_still_enforced() -> None:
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


def test_stage3_frontend_api_status_badge_playwright() -> None:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"

    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", "1423", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        url = "http://localhost:1423"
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
            page.get_by_test_id("backend-health-badge").wait_for(state="visible", timeout=30000)
            badge_text = page.get_by_test_id("backend-health-badge").inner_text()
            assert "SQLite" in badge_text or "Local" in badge_text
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
