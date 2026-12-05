import os
import re
import socket
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ARTIFACT_SHOTS = ROOT / "tests" / "screenshots"


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def test_no_raw_controls_and_no_bounce() -> None:
    forbidden = [r"<button[\s>]", r"<input[\s>]", r"<textarea[\s>]", r"<select[\s>]", r"<dialog[\s>]"]
    targets = [ROOT / "src" / "App.tsx", *sorted((ROOT / "src" / "features").rglob("*.tsx"))]
    bad: list[str] = []
    for path in targets:
        text = path.read_text(encoding="utf-8")
        for pat in forbidden:
            if re.search(pat, text):
                bad.append(f"{path.name} {pat}")
        assert 'type: "spring"' not in text and "whileTap" not in text, path.name
    assert not bad, bad


def test_notion_blocks_registered() -> None:
    slash = (ROOT / "src" / "features" / "editor" / "SlashCommandMenu.tsx").read_text(encoding="utf-8")
    for needle in ["toggle-h1", "toc", "action-button", "columns-4", "video", "audio", "db-form", "db-list"]:
        assert f'id: "{needle}"' in slash, needle
    assert 'id: "embed"' not in slash, "External third-party embeds must remain excluded"
    engine = (ROOT / "src" / "features" / "database" / "databaseEngine.ts").read_text(encoding="utf-8")
    assert '"scale"' in engine and '"form"' in engine and '"list"' in engine


def test_ui_parity_playwright() -> None:
    port = _free_port()
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"
    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"
    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", str(port), "--strictPort"],
        cwd=str(ROOT), env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    try:
        url = f"http://localhost:{port}"
        deadline = time.time() + 30
        ready = False
        while time.time() < deadline:
            try:
                with urllib.request.urlopen(url, timeout=1) as r:
                    if r.status == 200:
                        ready = True
                        break
            except Exception:
                time.sleep(0.4)
        assert ready, "dev server did not start"

        ARTIFACT_SHOTS.mkdir(parents=True, exist_ok=True)
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 800})
            errors: list[str] = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on(
                "console",
                lambda msg: errors.append(msg.text) if msg.type == "error" else None,
            )
            page.goto(url, wait_until="domcontentloaded", timeout=45000)
            page.get_by_test_id("workspace-sidebar").wait_for(state="visible", timeout=30000)

            # 1. Default 120% scale on html fontSize + clean Notion home + sidebar resize
            root_fs = page.evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)")
            assert root_fs >= 18.5, f"Expected >= 120% default scale (~19.2px), got {root_fs}"
            sidebar_panel = page.locator("#sidebar-panel")
            sbox_before = sidebar_panel.bounding_box()
            handle_box = page.get_by_test_id("sidebar-resize-handle").bounding_box()
            assert sbox_before and handle_box
            page.mouse.move(handle_box["x"] + handle_box["width"] / 2, handle_box["y"] + 200)
            page.mouse.down()
            page.mouse.move(handle_box["x"] + 90, handle_box["y"] + 200, steps=6)
            page.mouse.up()
            page.wait_for_timeout(150)
            sbox_after = sidebar_panel.bounding_box()
            assert sbox_after and sbox_after["width"] > sbox_before["width"] + 40, (sbox_before, sbox_after)

            # Check Journal Page single-color SVG calendar icon (not emoji 📅) & checkbox alignment
            page.get_by_test_id("sidebar-journal-btn").click()
            checkbox_label = page.locator('.notme-prosemirror ul[data-type="taskList"] li > label').first
            checkbox_p = page.locator('.notme-prosemirror ul[data-type="taskList"] li > div > p').first
            checkbox_label.wait_for(state="visible", timeout=5000)
            lbox = checkbox_label.bounding_box()
            pbox = checkbox_p.bounding_box()
            assert lbox and pbox
            l_mid = lbox["y"] + lbox["height"] / 2
            p_mid = pbox["y"] + pbox["height"] / 2
            assert abs(l_mid - p_mid) < 4.0, f"Checkbox vertical misalignment: {l_mid} vs {p_mid}"
            sidebar_text = page.get_by_test_id("workspace-sidebar").inner_text()
            assert "📅" not in sidebar_text, "Colored calendar emoji must not appear in Pages sidebar"
            page.screenshot(path=str(ARTIFACT_SHOTS / "fixed-v2-01-main-alignment.png"))

            # 2. Check rich Slash Menu + insert TOC, Button, Columns, Toggle H1
            editor = page.locator(".notme-prosemirror")
            editor.click()
            page.keyboard.press("End")
            page.keyboard.press("Enter")
            page.keyboard.type("/")
            menu = page.get_by_test_id("slash-command-menu")
            menu.wait_for(state="visible", timeout=5000)
            assert menu.locator('[data-testid^="slash-item-"]').count() >= 45
            page.screenshot(path=str(ARTIFACT_SHOTS / "fixed-v2-03-slash-menu-rich.png"))

            page.keyboard.type("toc")
            page.keyboard.press("Enter")
            page.get_by_test_id("block-toc").wait_for(state="visible", timeout=5000)

            editor.click()
            page.keyboard.press("End")
            page.keyboard.press("Enter")
            page.keyboard.type("/button")
            page.keyboard.press("Enter")
            page.get_by_test_id("block-action-button").wait_for(state="visible", timeout=5000)
            page.get_by_test_id("action-button-trigger").click()

            editor.click()
            page.keyboard.press("End")
            page.keyboard.press("Enter")
            page.keyboard.type("/columns")
            page.keyboard.press("Enter")
            page.get_by_test_id("block-columns").wait_for(state="visible", timeout=5000)

            # Callout tone switcher & TipTap Table controls + Synced Block persistence
            editor.locator(":scope > p").first.click()
            page.keyboard.press("End")
            page.keyboard.press("Enter")
            page.keyboard.type("/callout")
            menu.wait_for(state="visible", timeout=5000)
            page.get_by_test_id("slash-item-callout").click()
            callout = page.get_by_test_id("block-callout").first
            callout.wait_for(state="visible", timeout=5000)
            callout.get_by_test_id("callout-tone-btn").click()
            page.get_by_text("Peringatan", exact=True).click()
            assert callout.get_attribute("data-callout-tone") == "warning"

            editor.locator(":scope > p").first.click()
            page.keyboard.press("End")
            page.keyboard.press("Enter")
            page.keyboard.type("/table")
            menu.wait_for(state="visible", timeout=5000)
            page.get_by_test_id("slash-item-table").click()
            editor.locator("table td, table th").first.wait_for(state="visible", timeout=5000)
            editor.locator("table td, table th").first.click()
            page.get_by_test_id("table-controls-bar").wait_for(state="visible", timeout=5000)
            before_rows = editor.locator("table tr").count()
            page.get_by_test_id("table-add-row").click()
            assert editor.locator("table tr").count() == before_rows + 1

            editor.locator(":scope > p").first.click()
            page.keyboard.press("End")
            page.keyboard.press("Enter")
            page.keyboard.type("/synced")
            menu.wait_for(state="visible", timeout=5000)
            page.get_by_test_id("slash-item-synced").click()
            page.get_by_test_id("synced-content-input").fill("Blok sinkron aktif")
            synced_val = page.evaluate(
                "Object.entries(localStorage).filter(([k]) => k.startsWith('notme_synced_blocks_v1')).map(([,v]) => v).join(' ')"
            )
            assert synced_val and "Blok sinkron aktif" in synced_val

            page.get_by_test_id("page-more-btn").first.click()
            page.get_by_text("Tambah Cover", exact=True).wait_for(state="visible", timeout=5000)
            page.get_by_text("Tambah Cover", exact=True).click()
            page.get_by_test_id("page-cover").wait_for(state="visible", timeout=5000)
            page.screenshot(path=str(ARTIFACT_SHOTS / "fixed-v2-04-notion-blocks.png"))

            # 3. Settings: Dark mode & Light mode solid banner + unclipped circular swatch + Scale
            page.get_by_text("Settings", exact=True).first.click()
            page.get_by_text("Gelap", exact=True).first.click()
            sw = page.get_by_test_id("accent-swatch-indigo")
            sw.wait_for(state="visible", timeout=5000)
            box = sw.bounding_box()
            vp_box = page.locator('[data-radix-scroll-area-viewport]').last.bounding_box()
            assert box and abs(box["width"] - box["height"]) < 1.5, box
            assert vp_box and (box["x"] - vp_box["x"]) >= 4.0, (box, vp_box)
            page.wait_for_timeout(200)
            page.screenshot(path=str(ARTIFACT_SHOTS / "fixed-v2-02-settings-dark-swatch.png"))
            page.get_by_text("Terang", exact=True).first.click()
            page.wait_for_timeout(150)
            page.screenshot(path=str(ARTIFACT_SHOTS / "fixed-v5-settings-ring.png"))
            page.get_by_text("Tipografi", exact=True).first.click()
            page.get_by_test_id("setting-scale-110").click()
            page.keyboard.press("Escape")

            # 4. Blank page Notion-clean layout -> Quick Start Bar -> Form -> Add Scale prop & List View
            page.get_by_test_id("setting-scale-120").click() if False else None
            page.get_by_test_id("sidebar-new-page").click()
            page.get_by_test_id("quick-start-bar").wait_for(state="visible", timeout=5000)
            page.screenshot(path=str(ARTIFACT_SHOTS / "fixed-v3-01-notion-blank-page.png"))
            page.get_by_test_id("quick-form").click()
            page.get_by_test_id("db-form-view").wait_for(state="visible", timeout=5000)

            # Add Skala 1-5 property, customize Form Builder, and submit
            page.get_by_test_id("db-open-prop-editor").click()
            page.get_by_test_id("db-add-prop-btn").click()
            page.get_by_text("Skala 1–5", exact=True).click()
            page.get_by_test_id("prop-editor-save").click()
            page.get_by_test_id("form-builder-toggle").click()
            page.get_by_test_id("form-title-input").fill("Survei Kualitas")
            page.get_by_test_id("form-builder-toggle").click()
            page.get_by_test_id("form-scale-skor").wait_for(state="visible", timeout=5000)
            page.get_by_test_id("form-scale-skor").get_by_label("Skala 4").click()
            page.screenshot(path=str(ARTIFACT_SHOTS / "fixed-v2-05-database-form-scale.png"))
            page.get_by_test_id("db-form-submit").click()

            # Switch to List View, open Row Modal, test Gallery/Timeline/Chart customization
            page.get_by_test_id("db-switch-list").click()
            page.get_by_test_id("db-list-view").wait_for(state="visible", timeout=5000)
            assert page.get_by_test_id("db-list-row").count() >= 1
            page.get_by_test_id("db-list-row").first.locator("button").nth(1).click()
            page.get_by_test_id("db-row-modal").wait_for(state="visible", timeout=5000)
            page.screenshot(path=str(ARTIFACT_SHOTS / "fixed-v4-01-db-row-modal.png"))
            page.keyboard.press("Escape")

            page.get_by_test_id("db-switch-gallery").click()
            page.get_by_test_id("gallery-size-lg").click()
            page.get_by_test_id("gallery-card").first.wait_for(state="visible", timeout=5000)

            page.get_by_test_id("db-switch-timeline").click()
            page.get_by_test_id("timeline-scale-week").click()

            page.get_by_test_id("db-switch-chart").click()
            page.get_by_test_id("chart-type-donut").click()
            page.get_by_test_id("chart-type-horizontal").click()
            page.screenshot(path=str(ARTIFACT_SHOTS / "fixed-v4-02-db-chart-custom.png"))

            # 5. Production Knowledge Graph & Infinite Canvas
            page.get_by_test_id("workspace-sidebar").get_by_text("Graph View").click()
            graph = page.get_by_test_id("notme-knowledge-graph")
            graph.wait_for(state="visible", timeout=25000)
            before_graph_nodes = graph.locator(".react-flow__node").count()
            graph.get_by_test_id("graph-layout-tree").click()
            graph.get_by_test_id("graph-new-page-btn").click()
            assert graph.locator(".react-flow__node").count() == before_graph_nodes + 1
            page.screenshot(path=str(ARTIFACT_SHOTS / "fixed-v3-02-knowledge-graph.png"))

            page.get_by_test_id("graph-mode-canvas").click()
            canvas = page.get_by_test_id("notme-infinite-canvas")
            canvas.wait_for(state="visible", timeout=10000)
            before_edges = canvas.locator(".react-flow__edge").count()
            canvas.get_by_test_id("canvas-connect-tool-btn").click()
            canvas.get_by_test_id("canvas-note-c1").click()
            canvas.get_by_test_id("canvas-note-c4").click()
            assert canvas.locator(".react-flow__edge").count() == before_edges + 1

            # Draw stroke in flow-space ViewportPortal + undo button visibility
            canvas.get_by_test_id("canvas-draw-btn").click()
            cap = canvas.get_by_test_id("canvas-draw-capture").bounding_box()
            assert cap
            page.mouse.move(cap["x"] + 260, cap["y"] + 240)
            page.mouse.down()
            page.mouse.move(cap["x"] + 380, cap["y"] + 300, steps=6)
            page.mouse.up()
            canvas.get_by_test_id("canvas-undo-ink-btn").wait_for(state="visible", timeout=5000)
            page.screenshot(path=str(ARTIFACT_SHOTS / "fixed-v3-03-infinite-canvas.png"))

            assert not errors, errors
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
