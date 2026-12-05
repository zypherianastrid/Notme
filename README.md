<div align="center">
  <img src="src-tauri/icons/128x128.png" alt="Notme App Icon" width="112" height="112" />
  <h1>Notme</h1>
  <p>
    <strong>Local-First Knowledge Workspace, Block Editor, Relational Database, Knowledge Graph &amp; Infinite Canvas</strong>
  </p>
  <p>
    <code>THINK · LINK · FLOW</code> — Built with Tauri v2, Rust, SQLite (WAL + FTS5), React 19, TypeScript, and TipTap.
  </p>
  <p>
    <a href="https://github.com/zypherianastrid/Notme/releases/latest">
      <img src="https://img.shields.io/github/v/release/zypherianastrid/Notme?style=flat-square&color=4f46e5" alt="Latest Release" />
    </a>
    <img src="https://img.shields.io/badge/Platform-Windows%20x64-0ea5e9?style=flat-square" alt="Platform Windows x64" />
    <img src="https://img.shields.io/badge/Tauri-v2-24c8db?style=flat-square" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/React-19.1-61dafb?style=flat-square" alt="React 19" />
    <img src="https://img.shields.io/badge/Rust-2021-f97316?style=flat-square" alt="Rust" />
    <img src="https://img.shields.io/badge/SQLite-WAL%20%2B%20FTS5-10b981?style=flat-square" alt="SQLite WAL + FTS5" />
  </p>
</div>

---

## Overview

**Notme** adalah aplikasi desktop *local-first* untuk mencatat, mengelola basis data relasional, menghubungkan pengetahuan lewat grafik interaktif, dan melakukan brainstorming bebas di infinite whiteboard—semuanya tersimpan secara lokal di SQLite dengan pencarian instan **FTS5**.

---

## Screenshots

### Workspace, Block Editor & Slash Commands
| Main Workspace & Editor | Rich Slash Command Menu (`/` — 59 Commands) |
| :---: | :---: |
| ![Main Workspace](docs/screenshots/01-workspace-editor.png) | ![Slash Command Menu](docs/screenshots/02-slash-command-menu.png) |

### Relational Database Views (8 Interactive Views)
| Table View & Inline Property Editors | Chart Analytics & View Switcher |
| :---: | :---: |
| ![Database Table](docs/screenshots/03-database-table.png) | ![Database Chart](docs/screenshots/04-database-chart.png) |

### Knowledge Graph & Infinite Canvas
| Interactive Knowledge Graph | Infinite Whiteboard Canvas |
| :---: | :---: |
| ![Knowledge Graph](docs/screenshots/05-knowledge-graph.png) | ![Infinite Canvas](docs/screenshots/06-infinite-canvas.png) |

### Solid Modals, Light/Dark Themes & Accent Colors
| Light Mode Settings | Dark Mode Settings |
| :---: | :---: |
| ![Light Mode Settings](docs/screenshots/08-settings-light-mode.png) | ![Dark Mode Settings](docs/screenshots/07-settings-dark-mode.png) |

---

## Key Features

- **Notion-grade Block Editor (TipTap + Custom Extensions)**
  - **59 Slash Commands (`/`)** termasuk Headings (`H1`–`H4`), Toggle Headings, Lists, Task Checkboxes, Callouts, Toggles, Multi-Column Layouts (2–4 kolom), Table, Code Blocks dengan syntax highlighting (**Shiki**), Math Equations (**KaTeX**), Diagram **Mermaid**, Bookmarks, Table of Contents, Action Buttons, Synced Blocks, dan Page Links.
  - **Floating Formatting Toolbar**, block drag handle (`:::`) per baris, serta Find-in-Page (`Ctrl+F`).
- **Bi-Directional Wiki Links & Inspector Rail**
  - Ketik `[[Nama Halaman]]` untuk membuat atau menautkan halaman secara instan dengan autodeteksi Backlinks, Outline otomatis, dan stat dokumen di Inspector Rail.
- **8 Relational Database Views**
  - **Table**, **Board (Kanban)**, **List**, **Form**, **Calendar**, **Gallery**, **Timeline**, dan **Chart** (`Batang`, `Mendatar`, `Donat`) dengan Filter, Sort, Group, Property Schema Editor, serta Row Detail Modal.
- **Knowledge Graph & Infinite Canvas**
  - **Knowledge Graph** berbasis `@xyflow/react` dengan mode tata letak (`Terhubung`, `Radial`, `Hierarki`), filter simpul, navigasi langsung ke catatan, serta pembuatan tautan interaktif.
  - **Infinite Canvas** dengan sticky cards, konektor berarah, freehand/shape tools, warna aksen, serta konversi kartu menjadi halaman.
- **Produktivitas & Navigasi Workspace**
  - Multi-tab workspace dengan **Custom Frameless Titlebar**, sidebar collapsible & resizable, **Daily Journal** (`Jurnal Hari Ini`), **Smart Collections**, **Templates Gallery**, **Command Palette & Global FTS5 Search (`Ctrl+K`)**, **Snapshot Version History**, **Trash/Restore**, serta **Export/Import** (Markdown & JSON).
- **Kustomisasi Tampilan**
  - Tema **Terang**, **Gelap**, dan **Sistem**, 4 pilihan **Warna Aksen** (Indigo, Teal, Rose, Orange), pengaturan tipografi/lebar halaman, serta focus mode.

---

## Tech Stack (Jenis Stack)

| Layer | Technologies & Libraries |
| :--- | :--- |
| **Desktop Runtime & Backend** | **Tauri v2** (`2.7`), **Rust** (Edition 2021), **Tokio** (`1`), **Serde** (`1`), **thiserror** (`2`) |
| **Local Database & Search** | **SQLite** via `rusqlite` (`0.32`, bundled) dengan **WAL mode** & **FTS5** (`unicode61 remove_diacritics 2`) |
| **Frontend Framework** | **React** (`19.1.0`), **TypeScript** (`5.8.3`), **Vite** (`7.0.5`), **Bun** |
| **UI & Styling System** | **Tailwind CSS v4** (`4.1.11`), **Radix UI** (`dialog`, `dropdown-menu`, `popover`, `select`, `tabs`, `tooltip`, `scroll-area`, `switch`, `checkbox`, `context-menu`, `accordion`), **CVA**, **Framer Motion** (`12.23.6`), **Lucide Icons** (`0.525.0`), **Sonner** (`2.0.6`) |
| **State & Data Layer** | **Zustand** (`5.0.6`) + **Immer** (`10.1.1`), **TanStack React Query** (`5.83.0`) |
| **Rich Block Editor** | **TipTap** (`2.25.0`: `react`, `starter-kit`, `table`, `task-list`, `task-item`), **Shiki** (`3.7.0`), **KaTeX** (`0.16.22`), **Mermaid** (`11.9.0`) |
| **Database Views & Charts** | **TanStack React Table** (`8.21.3`), **Recharts** (`3.1.0`), **dnd-kit** (`core 6.3.1`, `sortable 10.0.0`), **date-fns** (`4.1.0`) |
| **Graph, Canvas & Layout** | **React Flow** (`@xyflow/react 12.8.2`), **cmdk** (`1.1.1`), **react-resizable-panels** (`3.0.3`) |
| **Automated E2E Testing** | **Python (`pytest`)** + **Playwright** |

---

## Project Architecture

```text
Notme/
├── src/
│   ├── components/ui/          # Design system primitives (Modal, Command, Select, Toast, Titlebar, ...)
│   ├── features/
│   │   ├── command-palette/    # Global Cmd+K / Ctrl+K command launcher
│   │   ├── database/           # Database engine, modals & 8 interactive views
│   │   ├── editor/             # TipTap editor, FloatingToolbar, SlashCommandMenu, custom nodes & views
│   │   ├── export/             # Markdown & JSON export/import workflows
│   │   ├── graph/              # Knowledge Graph & Infinite Canvas workspaces
│   │   ├── search/             # Full-text search modal (FTS5)
│   │   ├── templates/          # Page template gallery
│   │   ├── versions/           # Snapshot version history & restore
│   │   └── workspace/          # Shell, Sidebar, Tabs, PageView, Collections, Trash, Settings
│   ├── lib/                    # Tauri IPC wrapper, motion presets, theme tokens, utilities
│   ├── stores/                 # Zustand workspace & command stores
│   └── styles/                 # Design tokens & global CSS
├── src-tauri/
│   ├── src/
│   │   ├── commands/           # Tauri IPC command handlers
│   │   ├── db/                 # SQLite pool, migrations (FTS5 + tables), repository
│   │   ├── models/             # Rust serde data models
│   │   ├── error.rs            # Typed error handling
│   │   └── lib.rs              # Tauri app builder & command registration
│   ├── icons/                  # Desktop icons & NSIS installer assets
│   └── tauri.conf.json         # Tauri & NSIS bundler configuration
├── tests/                      # Python + Playwright end-to-end verification suites
├── docs/screenshots/           # Curated application screenshots
└── build installer.bat         # One-click Windows 64-bit NSIS installer build script
```

---

## Getting Started

### Prerequisites
- [Bun](https://bun.sh/) (v1.x)
- [Rust & Cargo](https://rustup.rs/) (stable MSVC toolchain on Windows)
- WebView2 Runtime (preinstalled on Windows 10/11)

### Run in Development
```bash
bun install
bun run typecheck
bunx tauri dev
```

### Build Windows x64 Installer (NSIS)
```bat
"build installer.bat"
```
Installer output:
- `src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/Notme_0.2.0_x64-setup.exe`
- `dist-installer/Notme_0.2.0_x64-setup.exe`

### Run Automated Checks
```bash
bun run typecheck
bun run build
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
python -m pytest tests/ -v
```

---

## Local Storage, Privacy & Backup

Notme is **100% offline-first** with zero cloud telemetry or external font/analytics requests:
- **SQLite Database (WAL + FTS5):** `%LOCALAPPDATA%\app.notme.workspace\notme.db`
- **Media Attachments:** `%LOCALAPPDATA%\app.notme.workspace\assets\`
- **Diagnostic Logs:** `%LOCALAPPDATA%\app.notme.workspace\logs\` (also accessible via **Settings → Data & Ekspor → Buka Folder Log**)
- **Backup & Portability:** Use **Ekspor & Impor → JSON Backup** to back up pages, hierarchy, databases, rows, tags, links, and version snapshots.

---

## Licensing & Release Notes
- License: [LICENSE](./LICENSE) (MIT)
- Release History: [CHANGELOG.md](./CHANGELOG.md)
- Open-Source Attributions: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)
- Public Installer Distribution: Configure Windows Authenticode signing and `TAURI_SIGNING_PRIVATE_KEY` secrets in `.github/workflows/ci.yml` prior to public releases.

---

## Releases

Download installer Windows 64-bit siap pakai pada halaman [GitHub Releases](https://github.com/zypherianastrid/Notme/releases):
- **`Notme_0.2.0_x64-setup.exe`** — Installer NSIS Windows x64 (`v0.2.0`).
