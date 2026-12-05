import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path

import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def test_package_json_uses_bun_and_required_dependencies() -> None:
    pkg_path = ROOT / "package.json"
    assert pkg_path.exists(), "package.json must exist"
    pkg = json.loads(pkg_path.read_text(encoding="utf-8"))

    scripts = pkg.get("scripts", {})
    assert "dev" in scripts
    assert "build" in scripts
    assert "typecheck" in scripts
    assert "tauri" in scripts
    for script_val in scripts.values():
        assert "npm " not in script_val
        assert "yarn " not in script_val
        assert "pnpm " not in script_val

    deps = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
    required_deps = [
        "react",
        "react-dom",
        "zustand",
        "@tanstack/react-query",
        "immer",
        "tailwindcss",
        "clsx",
        "tailwind-merge",
        "class-variance-authority",
        "@radix-ui/react-dialog",
        "@radix-ui/react-popover",
        "@radix-ui/react-dropdown-menu",
        "@radix-ui/react-context-menu",
        "@radix-ui/react-tooltip",
        "@radix-ui/react-tabs",
        "@radix-ui/react-select",
        "@radix-ui/react-switch",
        "@radix-ui/react-scroll-area",
        "@radix-ui/react-accordion",
        "@radix-ui/react-checkbox",
        "framer-motion",
        "react-resizable-panels",
        "lucide-react",
        "sonner",
        "@tiptap/react",
        "@tiptap/starter-kit",
        "shiki",
        "katex",
        "mermaid",
        "@dnd-kit/core",
        "@dnd-kit/sortable",
        "@tanstack/react-table",
        "recharts",
        "date-fns",
        "@xyflow/react",
        "cmdk",
        "@tauri-apps/api",
        "@tauri-apps/cli",
        "@tauri-apps/plugin-fs",
        "@tauri-apps/plugin-dialog",
        "@tauri-apps/plugin-window-state",
        "@tauri-apps/plugin-clipboard-manager",
        "typescript",
        "vite",
    ]
    missing = [d for d in required_deps if d not in deps]
    assert not missing, f"Missing required packages: {missing}"
    assert (ROOT / "bun.lock").exists() or (ROOT / "bun.lockb").exists(), "bun.lock must exist"


def test_tauri_config_and_capabilities() -> None:
    conf_path = ROOT / "src-tauri" / "tauri.conf.json"
    assert conf_path.exists(), "src-tauri/tauri.conf.json must exist"
    conf = json.loads(conf_path.read_text(encoding="utf-8"))

    build = conf.get("build", {})
    assert build.get("beforeDevCommand") == "bun run dev"
    assert build.get("beforeBuildCommand") == "bun run build"

    windows = conf.get("app", {}).get("windows", [])
    assert windows, "At least one window config required"
    assert windows[0].get("decorations") is False, "Window must be frameless (decorations: false)"

    cap_path = ROOT / "src-tauri" / "capabilities" / "default.json"
    assert cap_path.exists(), "capabilities/default.json must exist"
    cap = json.loads(cap_path.read_text(encoding="utf-8"))
    perms = cap.get("permissions", [])
    assert any("core:window" in p for p in perms)
    assert any("fs:" in p for p in perms)
    assert any("dialog:" in p for p in perms)
    assert any("clipboard-manager:" in p for p in perms)


def test_cargo_toml_has_required_crates() -> None:
    cargo_path = ROOT / "src-tauri" / "Cargo.toml"
    assert cargo_path.exists(), "src-tauri/Cargo.toml must exist"
    content = cargo_path.read_text(encoding="utf-8")
    for crate in [
        "tauri",
        "tokio",
        "serde",
        "serde_json",
        "rusqlite",
        "bundled",
        "tauri-plugin-fs",
        "tauri-plugin-dialog",
        "tauri-plugin-window-state",
        "tauri-plugin-clipboard-manager",
    ]:
        assert crate in content, f"Missing crate/feature in Cargo.toml: {crate}"


def test_modular_directory_structure_exists() -> None:
    expected_dirs = [
        ROOT / "src" / "components" / "ui",
        ROOT / "src" / "features",
        ROOT / "src" / "stores",
        ROOT / "src" / "lib",
        ROOT / "src" / "styles",
        ROOT / "src-tauri" / "src",
    ]
    for d in expected_dirs:
        assert d.is_dir(), f"Missing directory: {d}"


def test_frontend_renders_with_design_tokens_and_theme_switching() -> None:
    bun_exe = str(Path.home() / ".bun" / "bin" / "bun.exe")
    if not Path(bun_exe).exists():
        bun_exe = "bun"

    env = os.environ.copy()
    env["PATH"] = f"{Path.home() / '.bun' / 'bin'};{env.get('PATH', '')}"

    proc = subprocess.Popen(
        [bun_exe, "run", "dev", "--", "--port", "1421", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        url = "http://localhost:1421"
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

            page.goto(url, wait_until="domcontentloaded", timeout=45000)
            page.locator("[data-testid='notme-stage1-boot']").wait_for(state="visible", timeout=45000)
            page.wait_for_function(
                "() => getComputedStyle(document.documentElement).getPropertyValue('--notme-bg-app').trim() !== ''"
            )
            assert not errors, f"Page console errors: {errors}"

            # Verify design tokens in Light mode (default) matching UI reference
            tokens = page.evaluate(
                """() => {
                    const style = getComputedStyle(document.documentElement);
                    return {
                        bgApp: style.getPropertyValue('--notme-bg-app').trim(),
                        bgTitlebar: style.getPropertyValue('--notme-bg-titlebar').trim(),
                        bgSidebar: style.getPropertyValue('--notme-bg-sidebar').trim(),
                        textPrimary: style.getPropertyValue('--notme-text-primary').trim(),
                        borderHairline: style.getPropertyValue('--notme-border').trim(),
                        accent: style.getPropertyValue('--notme-accent').trim(),
                    };
                }"""
            )
            assert tokens["bgApp"].lower() == "#ffffff"
            assert tokens["bgTitlebar"].lower() == "#f4f4f2"
            assert tokens["bgSidebar"].lower() == "#f9f9f7"
            assert tokens["textPrimary"].lower() == "#1f2328"
            assert tokens["borderHairline"].lower() == "#e6e6e2"
            assert tokens["accent"].lower() == "#4f46e5"

            # Switch to dark mode via data-theme="dark" and check tokens match Settings.dc.html
            page.evaluate('document.documentElement.setAttribute("data-theme", "dark")')
            dark_tokens = page.evaluate(
                """() => {
                    const style = getComputedStyle(document.documentElement);
                    return {
                        bgApp: style.getPropertyValue('--notme-bg-app').trim(),
                        bgTitlebar: style.getPropertyValue('--notme-bg-titlebar').trim(),
                        bgSidebar: style.getPropertyValue('--notme-bg-sidebar').trim(),
                        textPrimary: style.getPropertyValue('--notme-text-primary').trim(),
                        borderHairline: style.getPropertyValue('--notme-border').trim(),
                    };
                }"""
            )
            assert dark_tokens["bgApp"].lower() == "#16181d"
            assert dark_tokens["bgTitlebar"].lower() == "#1d2026"
            assert dark_tokens["bgSidebar"].lower() == "#1a1d22"
            assert dark_tokens["textPrimary"].lower() == "#e6e8eb"
            assert dark_tokens["borderHairline"].lower() == "#2b2f37"

            # Verify root app shell renders cleanly
            assert page.locator("[data-testid='notme-stage1-boot']").is_visible()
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
