import os
import re
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def test_stage7_files_exist() -> None:
    required_files = [
        ROOT / "src" / "features" / "graph" / "KnowledgeGraphView.tsx",
        ROOT / "src" / "features" / "graph" / "InfiniteCanvasView.tsx",
        ROOT / "src" / "features" / "graph" / "GraphAndCanvasWorkspace.tsx",
        ROOT / "src" / "features" / "search" / "GlobalSearchModal.tsx",
    ]
    missing = [str(f.relative_to(ROOT)) for f in required_files if not f.exists()]
    assert not missing, f"Missing Stage 7 files: {missing}"


def test_no_raw_native_controls_in_stage7_features() -> None:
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


def test_graph_canvas_and_fts5_search_playwright() -> None:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"

    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", "1427", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        url = "http://localhost:1427"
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
        assert ready, "Vite dev server did not start on http://localhost:1427"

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

            # 1. Open Graph View from sidebar
            page.get_by_test_id("workspace-sidebar").get_by_text("Graph View").click()
            graph = page.get_by_test_id("notme-knowledge-graph")
            graph.wait_for(state="visible", timeout=10000)
            assert graph.locator(".react-flow__node").count() >= 3

            # 2. Switch to Infinite Canvas and add a new Note card
            page.get_by_test_id("graph-mode-canvas").click()
            canvas = page.get_by_test_id("notme-infinite-canvas")
            canvas.wait_for(state="visible", timeout=5000)
            initial_cards = canvas.locator(".react-flow__node").count()
            page.get_by_role("button", name="Note card").click()
            page.wait_for_timeout(200)
            assert canvas.locator(".react-flow__node").count() == initial_cards + 1

            # 3. Open Global FTS5 Search via Ctrl+Shift+F and search
            page.keyboard.press("Control+Shift+F")
            search_modal = page.get_by_test_id("global-fts-search")
            search_modal.wait_for(state="visible", timeout=5000)
            search_input = page.get_by_test_id("global-fts-input")
            search_input.fill("local-first")
            page.get_by_test_id("global-fts-hit").first.wait_for(state="visible", timeout=5000)
            assert "Product Roadmap" in page.get_by_test_id("global-fts-hit").first.inner_text()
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
