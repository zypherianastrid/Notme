import os
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def test_tahap4b_reparent_and_release_docs_contracts() -> None:
    sidebar_ts = (ROOT / "src" / "features" / "workspace" / "Sidebar.tsx").read_text(encoding="utf-8")
    assert "move-page-modal" in sidebar_ts
    assert "Pindahkan ke..." in sidebar_ts
    assert "onRequestMove" in sidebar_ts

    readme_md = (ROOT / "README.md").read_text(encoding="utf-8")
    assert "app.notme.workspace" in readme_md
    assert "notme.db" in readme_md
    assert "pytest tests/ -v" in readme_md
    assert "LICENSE" in readme_md and "CHANGELOG.md" in readme_md


def test_tahap4b_sidebar_reparenting_and_wcag_a11y_playwright() -> None:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"

    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", "1435", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        url = "http://localhost:1435"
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
        assert ready, "Vite dev server did not start on http://localhost:1435"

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

            # 1. Create a fresh page & reparent it under "Product Roadmap" via Sidebar context menu -> move-page-modal
            page.get_by_test_id("sidebar-new-page").click()
            page.wait_for_timeout(200)
            page.get_by_test_id("workspace-sidebar").get_by_text("Halaman Baru").first.click(button="right")
            page.get_by_text("Pindahkan ke...").click()
            modal = page.get_by_test_id("move-page-modal")
            modal.wait_for(state="visible", timeout=5000)
            modal.get_by_text("Product Roadmap").click()
            page.wait_for_timeout(250)

            # Verify Halaman Baru is nested under Product Roadmap (depth > 0 padding >= 20px)
            nested_row = page.get_by_test_id("workspace-sidebar").locator("div.group").filter(has_text="Halaman Baru").first
            pad_left = nested_row.evaluate("el => parseFloat(getComputedStyle(el).paddingLeft)")
            assert pad_left >= 20, f"Expected nested padding >= 20px, got {pad_left}"

            # 2. Automated DOM WCAG & A11y audit (Light Mode, Dark Mode, & Narrow 900x600)
            a11y_script = """() => {
              const issues = [];
              // Check nested interactive elements
              const interactives = Array.from(document.querySelectorAll('button, a[href], [role="button"], input, select, textarea'));
              for (const el of interactives) {
                const style = getComputedStyle(el);
                if (style.display === 'none' || style.visibility === 'hidden') continue;
                const parentInteractive = el.parentElement?.closest('button, a[href], [role="button"]');
                if (parentInteractive && parentInteractive !== el) {
                  issues.push('Nested interactive: ' + el.tagName + ' inside ' + parentInteractive.tagName);
                }
              }
              // Check visible buttons have accessible names
              for (const btn of Array.from(document.querySelectorAll('button, [role="button"]'))) {
                const r = btn.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) continue;
                const name = (btn.innerText || btn.getAttribute('aria-label') || btn.getAttribute('aria-labelledby') || btn.getAttribute('title') || '').trim();
                if (!name) {
                  issues.push('Unnamed button: ' + btn.outerHTML.slice(0, 80));
                }
              }
              // Check images have alt
              for (const img of Array.from(document.querySelectorAll('img'))) {
                if (!img.hasAttribute('alt')) issues.push('Missing alt on img: ' + img.src);
              }
              // Check WCAG contrast ratio on primary text vs app/elevated bg
              const parseRgb = (str) => {
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 1;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = str;
                ctx.fillRect(0, 0, 1, 1);
                return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
              };
              const luminance = ([r, g, b]) => {
                const [rs, gs, bs] = [r, g, b].map(c => {
                  const s = c / 255;
                  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
                });
                return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
              };
              const cs = getComputedStyle(document.documentElement);
              const fg = parseRgb(cs.getPropertyValue('--notme-text-primary').trim() || '#111827');
              const bgApp = parseRgb(cs.getPropertyValue('--notme-bg-app').trim() || '#ffffff');
              const l1 = luminance(fg);
              const l2 = luminance(bgApp);
              const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
              if (ratio < 4.5) {
                issues.push('WCAG AA contrast < 4.5 on --notme-text-primary vs --notme-bg-app: ' + ratio.toFixed(2));
              }
              return { issues, contrastRatio: Number(ratio.toFixed(2)) };
            }"""

            light_res = page.evaluate(a11y_script)
            assert not light_res["issues"], f"Light mode A11y issues: {light_res}"

            # Switch to Dark Mode and narrow viewport 900x600
            page.keyboard.press("Control+k")
            page.locator("[cmdk-input]").fill("Mode Gelap")
            page.get_by_text("Ganti ke Mode Gelap").first.click()
            page.set_viewport_size({"width": 900, "height": 600})
            page.wait_for_timeout(150)

            dark_res = page.evaluate(a11y_script)
            assert not dark_res["issues"], f"Dark 900x600 A11y issues: {dark_res}"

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
