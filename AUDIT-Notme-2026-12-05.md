# Laporan Audit Kesiapan Produksi — Notme

**Halaman Judul**

| Atribut | Detail |
| :--- | :--- |
| **Nama Proyek** | Notme (`THINK · LINK · FLOW`) |
| **Versi Diaudit** | `v0.1.0` (`package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`) |
| **Commit / Snapshot** | `a63469a` (`feat: initial Notme workspace release v0.1.0 with README and screenshots`) |
| **Tanggal Audit** | 2026-12-05 |
| **Tim Audit (Peran)** | Principal Software Architect, Senior Security Engineer (AppSec), Staff UX Designer, Performance Engineer, QA/SRE Lead |
| **Cakupan Materi Diaudit** | Seluruh source code `src/` (66 file), backend Rust `src-tauri/src/` (9 file) & konfigurasi/capabilities Tauri, skrip build `build installer.bat` & `vite.config.ts`, suite uji `tests/verify_stage1.py`–`verify_stage10_notion_parity.py`, screenshot `docs/screenshots/` & `tests/screenshots/`, `README.md`, `OPTIMIZATION_REPORT.md`, output build `dist/` & `dist-installer/` |
| **Keluhan / Fokus User** | *(Dikosongkan — audit menyeluruh apakah aplikasi siap produksi atau masih prototype dengan terlalu banyak fitur)* |
| **Versi Audit / Prompt** | Production Readiness Audit Framework v3.0 (Fase -1 s/d Fase 4) |

---

## 1. Daftar Isi

- [0. Halaman Judul](#laporan-audit-kesiapan-produksi--notme)
- [1. Daftar Isi](#1-daftar-isi)
- [2. Ringkasan Eksekutif](#2-ringkasan-eksekutif)
- [3. Profil Proyek Otomatis (Fase -1)](#3-profil-proyek-otomatis-fase--1)
- [4. Peta Arsitektur & Alur (Fase 0)](#4-peta-arsitektur--alur-fase-0)
- [5. Penyesuaian Checklist (Fase 0)](#5-penyesuaian-checklist-fase-0)
- [6. Scorecard Keseluruhan](#6-scorecard-keseluruhan)
- [7. Audit Detail per Dimensi (A–L)](#7-audit-detail-per-dimensi-a-l)
  - [A. Workflow & Kematangan Fungsional](#a-workflow--kematangan-fungsional)
  - [B. UX (User Experience)](#b-ux-user-experience)
  - [C. UI & Desain Visual](#c-ui--desain-visual)
  - [D. Aksesibilitas](#d-aksesibilitas)
  - [E. Performa](#e-performa)
  - [F. Kompatibilitas & Integrasi](#f-kompatibilitas--integrasi)
  - [G. Keamanan](#g-keamanan)
  - [H. Keandalan & Penanganan Error](#h-keandalan--penanganan-error)
  - [I. Arsitektur & Kualitas Kode](#i-arsitektur--kualitas-kode)
  - [J. Testing & Observabilitas](#j-testing--observabilitas)
  - [K. Build, Rilis & Distribusi](#k-build-rilis--distribusi)
  - [L. Dokumentasi, Legal & Dukungan](#l-dokumentasi-legal--dukungan)
- [8. Kartu Temuan Lengkap](#8-kartu-temuan-lengkap)
- [9. Tabel Rekap Semua Temuan](#9-tabel-rekap-semua-temuan)
- [10. Analisis Alur Kritis](#10-analisis-alur-kritis)
- [11. Deteksi Prototype Smell](#11-deteksi-prototype-smell)
- [12. Akar Masalah Sistemik](#12-akar-masalah-sistemik)
- [13. Quick Wins](#13-quick-wins)
- [14. Roadmap Prioritas](#14-roadmap-prioritas)
- [15. Checklist Go/No-Go Rilis](#15-checklist-gono-go-rilis)
- [16. Rencana Verifikasi](#16-rencana-verifikasi)
- [17. Rencana Audit Ulang](#17-rencana-audit-ulang)
- [18. Batasan Audit](#18-batasan-audit)
- [19. Lampiran](#19-lampiran)

---

## 2. Ringkasan Eksekutif

> [!NOTE]
> **Pembaruan Status Perbaikan (2026-12-06 — Pasca Tahap 1, 2, 3, & Tahap 4A–4B):**
> Seluruh **19 temuan (`F-01` s/d `F-19`)** beserta peningkatan rilis **Tahap 4A–4B** (code splitting modul/modal berat, orphan asset GC `$APPDATA/assets/`, Dark Mode `GalleryView`, reparenting halaman Sidebar, benchmark 1.000 halaman SQLite WAL/FTS5, audit DOM WCAG Light/Dark/`900×600`, dan dokumentasi backup/data di `README.md`) telah selesai dan terverifikasi pasca-edit:
> - **Verifikasi Otomatis Terakhir:** `tsc --noEmit` (`exit 0`), `vite build` (`exit 0`, `5343 modules`), `cargo test` (**10/10 passed**, benchmark 1.000 halaman `update p95 = 3.91 ms` & `FTS5 p95 = 4.61 ms`), `cargo clippy -- -D warnings` (`exit 0`), `py_compile`, serta `pytest tests/ -v` (**44/44 passed**).
> - **Verdict Terbaru:** **SIAP RILIS INTERNAL / PRE-GA (`9.0 / 10`)** *(naik dari baseline `5.0 / 10` → Tahap 1–3 `8.5 / 10` → Tahap 4 `9.0 / 10`)*.
> - **Prasyarat Eksternal Menuju Rilis Publik `10/10` (`GA`):** (1) Sertifikat **Windows Authenticode** + `tauri-plugin-updater` key/endpoint publik, (2) uji instalasi/upgrade installer NSIS fisik & `tauri-driver` pada mesin Windows bersih, dan (3) pemindaian CVE daring `cargo audit` / `bun audit`.

### Verdict Awal (Baseline 2026-12-05): ~~BELUM SIAP PRODUKSI~~ → Verdict Terkini (2026-12-06): **SIAP RILIS INTERNAL / PRE-GA (`9.0 / 10`)**

**Skor Keseluruhan Berbobot: `9.0 / 10`** *(Baseline: `5.0 / 10` · Pasca-Tahap 3: `8.5 / 10`)*

Notme memiliki fondasi visual, desain token, dan arsitektur modular yang jauh di atas rata-rata prototype awal: backend Rust dengan SQLite WAL + FTS5 cukup bersih, `tsc --noEmit`, `cargo test` (3/3), dan `cargo clippy -- -D warnings` lulus bersih. Namun, di balik daftar fitur yang sangat ambisius (59 slash command, 8 database view, knowledge graph, infinite canvas, version history, ekspor/impor), **aplikasi ini belum aman untuk data pengguna nyata di produksi**. Terdapat **4 Blocker** dan **5 Critical** yang menyentuh integritas data, konsistensi persistensi, dan keamanan WebView.

### 5 Masalah Terbesar

1. **🔴 [F-01] Risiko Kehilangan Data pada Auto-Save 350 ms:** `NotmeEditor.tsx` membatalkan timer simpan tertunda saat unmount/pindah halaman tanpa flush, sehingga ketikan terakhir sebelum pindah halaman atau menutup aplikasi bisa hilang diam-diam.
2. **🔴 [F-02] Split-Brain antara `content_json`, `blocks`, `links`, & `snapshots`:** Restore snapshot tidak memperbarui `blocks`/`links`; Graph & Unlinked Mentions memodifikasi `links` tanpa memperbarui `content_json`, sehingga edit berikutnya di editor langsung menimpa koneksi yang baru dibuat/dihapus.
3. **🔴 [F-03] Identitas Halaman Database Sangat Rapuh + Data Dummy:** Penentuan halaman database bergantung pada `page.title === "Sprint Board" || page.icon === "database"`. Mengganti ikon menghapus tampilan database; membuat database baru menyuntikkan 6 baris tugas fiktif ("Rina", "Dika", "Sari") via side-effect di dalam `useQuery`.
4. **🔴 [F-04] Persistensi Pengaturan & Backup/Restore JSON Tidak Utuh:** Pengaturan tampilan (`themeMode`, `accentTheme`, `editorFontFamily`, `editorScale`, `preferredDbViews`, tabs) hilang setiap aplikasi ditutup; `parseJsonBackupImport` mengabaikan database, relasi, tag, snapshot, dan hierarki; Canvas & Synced Blocks hidup di `localStorage` global.
5. **🟠 [F-05] Keamanan WebView Longgar (`csp: null`) + Sanitasi SVG Regex:** Tauri menonaktifkan CSP sepenuhnya (`"csp": null`), `MermaidView` memakai sanitasi regex tidak lengkap sebelum `dangerouslySetInnerHTML`, dan `index.html` tetap melakukan request eksternal ke `fonts.googleapis.com` di aplikasi "offline-first".

### 5 Kekuatan yang Perlu Dipertahankan

1. **Design System Konsisten & Zero Native Controls:** Primitif UI (`src/components/ui/*`) berbasis Radix UI + CVA + token CSS terpadu (`tokens.css`) dengan dukungan Light/Dark dan 4 tema aksen yang rapi tanpa kontrol HTML mentah di `features/`.
2. **Backend Rust & SQLite WAL + FTS5 yang Terstruktur:** Pemisahan `commands/mod.rs` → `db/repository.rs` dengan `spawn_blocking`, `rusqlite` bundled, migrasi idempoten, dan FTS5 `unicode61 remove_diacritics 2`.
3. **Kaya Fitur Produktivitas Offline:** TipTap editor dengan berbagai blok kustom, 8 tampilan database (`Table`, `Board`, `List`, `Form`, `Calendar`, `Gallery`, `Timeline`, `Chart`), Knowledge Graph, dan Infinite Canvas sudah terhubung secara visual.
4. **Build TypeScript & Rust Ketat:** `tsconfig.json` mengaktifkan `strict`, `noUnusedLocals`, `noUnusedParameters`; `cargo clippy -- -D warnings` dan `cargo test` berjalan cepat dan bersih.
5. **Skrip Packaging Desktop Terotomasi:** `build installer.bat` sudah mengotomasi validasi tipe, kompilasi Tauri x64, dan menghasilkan installer NSIS (`dist-installer/Notme_0.1.0_x64-setup.exe`).

### Penilaian Utama: Prototype Kebanyakan Fitur vs Siap Produksi?

Ya—proyek ini menunjukkan pola klasik **"feature-rich prototype"**: permukaan fitur dibuat sangat luas (mengejar paritas Notion dan AFFiNE sekaligus dalam 10 stage), sementara keandalan dasar seperti persistensi preferensi, penghapusan cover (`F-11` gagal di SQLite!), penanganan error mutasi, isolasi per workspace, dan pengujian terhadap binary desktop nyata tertinggal jauh di belakang. Seluruh 11 tes Playwright yang lulus saat ini **hanya menguji mock in-memory di browser**, bukan aplikasi desktop Tauri + SQLite yang sesungguhnya.

---

## 3. Profil Proyek Otomatis (Fase -1)

| # | Field | Nilai | Bukti (File / Baris / Sinyal) | Keyakinan |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Nama & Versi Aplikasi** | `Notme` v`0.1.0` | `package.json:2,4`, `src-tauri/Cargo.toml:2-3`, `src-tauri/tauri.conf.json:3-4` | **Tinggi** |
| 2 | **Tujuan & Masalah yang Diselesaikan** | Workspace pengetahuan *local-first* desktop untuk catatan blok kaya, database relasional multi-tampilan, knowledge graph bi-directional, dan infinite canvas tanpa ketergantungan cloud. | `README.md:4-9,26`, `src-tauri/Cargo.toml:4`, `src-tauri/src/db/migrations.rs:17-136` | **Tinggi** |
| 3 | **Jenis Proyek** | Aplikasi Desktop Native (Tauri v2 hybrid Rust + React SPA) dengan fallback *Web Preview* in-memory. | `src-tauri/tauri.conf.json`, `src/lib/tauri-api.ts:212-225`, `src/App.tsx` | **Tinggi** |
| 4 | **Tech Stack Lengkap** | **Backend/Runtime:** Tauri v2 (`2.7`), Rust 2021, Tokio `1`, Rusqlite `0.32` (bundled SQLite WAL + FTS5), Serde `1`, Thiserror `2`, Chrono `0.4`, UUID `1`. **Frontend:** React `19.1.0`, TypeScript `5.8.3`, Vite `7.0.5`, Bun (`bun.lock`), Tailwind CSS v4 `4.1.11`, Radix UI, Framer Motion `12.23.6`, Zustand `5.0.6` + Immer `10.1.1`, TanStack Query `5.83.0` & Table `8.21.3`, TipTap `2.25.0`, Shiki `3.7.0`, KaTeX `0.16.22`, Mermaid `11.9.0`, React Flow `@xyflow/react 12.8.2`, Recharts `3.1.0`, dnd-kit, cmdk `1.1.1`, Sonner `2.0.6`, Lucide `0.525.0`. | `package.json:13-74`, `src-tauri/Cargo.toml:15-27`, `bun.lock` | **Tinggi** |
| 5 | **Platform & Lingkungan Target** | Windows 64-bit (`x86_64-pc-windows-msvc`, WebView2, installer NSIS `currentUser`); tidak ada konfigurasi/build untuk macOS/Linux yang diuji. | `src-tauri/tauri.conf.json:31-52`, `build installer.bat:35`, `README.md:14,126-129` | **Tinggi** |
| 6 | **Perkiraan Target Pengguna & Skenario Utama** | Pengguna individu (*knowledge worker*, developer, mahasiswa, peneliti) yang mencatat harian, mengelola tugas/proyek offline, memetakan relasi catatan, dan melakukan brainstorming visual. | `README.md:26,56-69`, `OPTIMIZATION_REPORT.md:13`, `src/lib/templates.ts:16-108` | **Sedang** |
| 7 | **Daftar Modul/Komponen & Entry Point** | **Frontend Entry:** `index.html` → `src/main.tsx` → `src/App.tsx`. **Modul UI:** `components/ui` (22 primitif), `features/workspace` (`WorkspaceShell`, `Sidebar`, `PageView`, `CollectionsView`, `TrashView`, `PageTagPicker`), `features/editor` (`NotmeEditor`, `SlashCommandMenu`, `FloatingToolbar`, `FindInPageBar`, `PageInspectorRail`, `PeekPageModal`, `WikiLinkMenu`, 12 extensions, 10 node views), `features/database` (`databaseEngine`, `DatabaseView`, `DatabaseRowModal`, `PropertyEditorModal`, 8 views), `features/graph` (`GraphAndCanvasWorkspace`, `KnowledgeGraphView`, `InfiniteCanvasView`), `features/search`, `features/command-palette`, `features/templates`, `features/versions`, `features/export`, `features/design-system`. **Backend Entry:** `src-tauri/src/main.rs` → `lib.rs` (`run()`), `commands/mod.rs` (34 IPC commands), `db/` (`pool.rs`, `migrations.rs`, `repository.rs`), `models/mod.rs`, `error.rs`. | `src/`, `src-tauri/src/` | **Tinggi** |
| 8 | **Batas Kepercayaan (Trust Boundary)** | Single-user local desktop tanpa autentikasi/login. Input tidak tepercaya berasal dari: (a) konten file impor (`.md`, `.json`) & berkas media lokal, (b) input user di editor (LaTeX, Mermaid, HTML/paste, `coverUrl`, `BookmarkView` URL), (c) `localStorage` WebView2, dan (d) argumen IPC dari frontend WebView ke backend Rust (`commands/mod.rs`). Tidak ada server HTTP/API eksternal selain `<link>` Google Fonts di `index.html`. | `index.html:11-14`, `src-tauri/capabilities/default.json`, `src/lib/export-import.ts`, `src-tauri/src/commands/mod.rs` | **Tinggi** |
| 9 | **Data yang Disimpan/Diproses & Sensitivitasnya** | Catatan pribadi/dokumen (`pages`, `blocks`, `snapshots`), database tugas/catatan (`databases`, `database_rows`), relasi & tag (`links`, `tags`), lampiran media (base64 data URI di SQLite), state kanvas & template kustom (`localStorage`). **Sensitivitas:** Sedang–Tinggi (data pengetahuan pribadi/kerja pengguna disimpan plaintext di `%APPDATA%/.../notme.db` tanpa enkripsi at-rest). | `src-tauri/src/lib.rs:20`, `src-tauri/src/db/migrations.rs`, `src/features/editor/nodes/EmbedView.tsx:19,98` | **Tinggi** |
| 10 | **Mekanisme Build, Rilis & Distribusi** | Skrip batch lokal `build installer.bat` menjalankan `bun install` → `bun run typecheck` → `bunx tauri build --target x86_64-pc-windows-msvc --bundles nsis` → menyalin ke `dist-installer/`. **Tidak ada** CI/CD (`.github/workflows` tidak ada), tidak ada code signing, tidak ada auto-updater. | `build installer.bat`, `src-tauri/tauri.conf.json:31-52`, `dist-installer/Notme_0.1.0_x64-setup.exe` | **Tinggi** |
| 11 | **Status Testing, Logging, CI & Dokumentasi** | **Testing:** 3 unit test Rust (`cargo test`), 10 file Python/Playwright (`tests/verify_stage1..10`) yang hanya menguji browser Vite preview mock; `pytest tests/` mengoleksi 0 item karena penamaan `verify_*`. **Logging:** hanya `console.error` di `NotmeErrorBoundary.tsx:24`, nihil logging file di Rust. **CI:** Tidak ada. **Dokumentasi:** `README.md` (informatif + 8 screenshot) & `OPTIMIZATION_REPORT.md` (laporan audit internal sebelumnya). | `src-tauri/src/db/repository.rs:893-1105`, `tests/`, `README.md`, `OPTIMIZATION_REPORT.md` | **Tinggi** |
| 12 | **Tahap Kematangan yang Tampak** | **Klaim di `README.md`:** rilis desktop v0.1.0 siap pakai dengan installer Windows. **Realitas Teknis:** **Beta Awal / Prototype Kaya Fitur** — UI dan komponen sudah jauh lebih rapi dari MVP kasar, namun integritas data, persistensi, error handling, dan cakupan test runtime desktop belum memenuhi standar produksi. | `README.md:156-159`, temuan `F-01` s/d `F-19` | **Tinggi** |

### Daftar Asumsi Eksplisit
1. Aplikasi ditujukan sebagai aplikasi **desktop local-first single-user di Windows x64** (`tauri.conf.json` hanya menarget `nsis`), sedangkan mode browser non-Tauri di `tauri-api.ts` adalah sarana preview/testing.
2. Folder `AFFiNE-canary/` dan `Notme — UI Design-project/` di root adalah bahan referensi desain/arsitektur eksternal (sudah tercantum di `.gitignore:21-25`) dan bukan bagian dari artefak rilis Notme.
3. Tidak ada backend cloud atau sinkronisasi multi-device yang aktif di `v0.1.0`.

### Pertanyaan Konfirmasi (Maks. 5, Paling Memengaruhi Arah Perbaikan)
1. **Model Database & Halaman:** Apakah satu halaman memang hanya boleh menjadi *salah satu* antara Dokumen atau Database (`isDatabasePage`), atau Database seharusnya bisa disematkan sebagai blok di dalam halaman dokumen (seperti Notion)?
2. **Keamanan & Aset Lokal:** Apakah berkas gambar/video/lampiran di `EmbedView` dan sampul halaman ingin disimpan sebagai **file terpisah di folder `app_data_dir/assets/`** (menggunakan Tauri asset protocol) alih-alih base64 raksasa di SQLite?
3. **Mode Preview Browser:** Apakah mode preview non-Tauri (`tauri-api.ts` in-memory mock) akan dipertahankan hanya untuk development/testing, ataukah nantinya Notme juga akan dirilis sebagai Web/PWA?
4. **Target Rilis v0.1 / v1.0:** Apakah prioritas utama Anda saat ini merilis versi **stabil & ramping untuk Windows** (dengan memangkas/menunda fitur belum matang seperti `Relation`/`Rollup`), atau melengkapi seluruh fitur Notion-parity sebelum rilis publik?
5. **Enkripsi / Privasi Lokal:** Apakah pengguna membutuhkan fitur proteksi workspace (PIN/password atau enkripsi SQLite/SQLCipher), atau cukup mengandalkan keamanan akun OS Windows?

---

## 4. Peta Arsitektur & Alur (Fase 0)

### Diagram Arsitektur, Alur Data & Trust Boundary

```mermaid
flowchart TB
    subgraph TrustBoundary_Untrusted["Untrusted / External Inputs"]
        UserFiles["File Impor (.md, .json) & Media Lokal (IMG/VID/AUD)"]
        UserText["Input Editor (Markdown, LaTeX, Mermaid, URL)"]
        GoogleFonts["Eksternal: fonts.googleapis.com (index.html)"]
    end

    subgraph WebView["Tauri WebView2 (CSP: null) — React 19 + TS"]
        App["App.tsx + NotmeErrorBoundary"]
        Stores["Zustand Stores (in-memory only, NO persist)"]
        Query["TanStack React Query (Cache)"]
        Modules["Features: Editor (TipTap/Shiki/Mermaid/KaTeX) | Database (8 Views) | Graph/Canvas (React Flow) | Export/Versions"]
        LocalStorage["WebView localStorage (Canvas, Synced Blocks, Custom Templates, Graph Pos)"]
        ApiBridge["src/lib/tauri-api.ts (IPC invoke / Web Mock Fallback)"]
    end

    subgraph RustCore["Rust Backend (src-tauri)"]
        Cmds["commands/mod.rs (34 async Tauri commands + spawn_blocking)"]
        Pool["db/pool.rs (DbPool 4 koneksi, Mutex + Condvar tanpa timeout)"]
        Repo["db/repository.rs + migrations.rs"]
        SQLite[("notme.db (SQLite WAL + FTS5) di app_data_dir")]
    end

    UserFiles --> Modules
    UserText --> Modules
    GoogleFonts -.->|"Runtime HTTP font load"| WebView
    App --> Stores
    App --> Query
    Modules --> Stores
    Modules --> Query
    Modules --> LocalStorage
    Query --> ApiBridge
    Modules --> ApiBridge
    ApiBridge -->|"Tauri IPC (JSON serde)"| Cmds
    Cmds --> Pool
    Pool --> Repo
    Repo --> SQLite
```

### Diagram User Journey Utama

```mermaid
flowchart LR
    Boot["Buka App -> Load Workspaces & Pages"] --> Nav["Sidebar / Ctrl+K / Tab"]
    Nav --> Doc["Buka Halaman Dokumen"]
    Nav --> DB["Buka Sprint Board / Konversi Database"]
    Nav --> Graph["Graph View / Infinite Canvas"]
    Nav --> Trash["Trash / Smart Collections / Templates"]

    Doc --> Edit["Ketik Blok / Slash / [[WikiLink]]"]
    Edit -->|"Debounce 350ms"| Save["updatePage + replacePageBlocks + syncPageLinks"]
    Doc --> Export["Ekspor MD / HTML / PDF / JSON"]
    Doc --> Snap["Snapshot & Restore Versi"]
```

### Matriks Kematangan Fitur Lengkap

| Fitur / Modul | Lokasi | Status Kematangan | Catatan Bukti |
| :--- | :--- | :--- | :--- |
| **Shell, Titlebar & Multi-Tab** | `App.tsx`, `NotmeTitlebar.tsx`, `WorkspaceShell.tsx` | **Sebagian** | Tab & split-pane berjalan, namun state tidak persisten, `isMaximized` awal salah, scale merusak layout global. |
| **Sidebar Page Tree & DnD** | `Sidebar.tsx` | **Sebagian** | Tree & reorder sibling berjalan; drag antar parent belum ada, trash parent bikin child orphan, switch workspace tidak reset tab. |
| **TipTap Block Editor & Slash Menu (59 cmd)** | `NotmeEditor.tsx`, `SlashCommandMenu.tsx`, `FloatingToolbar.tsx` | **Sebagian** | Kaya blok, tapi auto-save timer dibatalkan saat pindah halaman, `CodeBlock` scroll desync, `Columns` hanya textarea datar. |
| **Wiki Links & Backlinks / Inspector** | `WikiLinkNode.ts`, `PageInspectorRail.tsx` | **Sebagian** | Backlink query works, tapi `Inspector` tersembunyi <1024px (`hidden lg:flex`), `Unlinked Mentions` salah logika, `handleLinkMention` hapus link lain. |
| **Find in Page (`Ctrl+F`)** | `FindInPageBar.tsx`, `PageView.tsx` | **Sebagian** | Hitung jumlah match jalan, tapi tanpa highlight visual di editor & mati di mode split-pane (`compact`). |
| **Media Lokal & Synced Blocks** | `EmbedView.tsx` | **Prototype** | Media disimpan sebagai base64 raksasa di JSON SQLite; Synced block hidup di `localStorage` (bukan SQLite). |
| **Relational Database (8 Views)** | `DatabaseView.tsx`, `views/*.tsx`, `databaseEngine.ts` | **Sebagian** | Table/Board/List/Calendar/Gallery/Timeline/Chart/Form tampil baik, namun auto-seed dummy rows, deteksi DB via title/icon rapuh, race condition di TimelineView, `Relation`/`Rollup` palsu. |
| **Knowledge Graph** | `KnowledgeGraphView.tsx` | **Sebagian** | Tampil & drag OK, tapi tambah/hapus edge tidak sinkron dengan `content_json` halaman sehingga tertimpa saat edit. |
| **Infinite Canvas** | `InfiniteCanvasView.tsx` | **Prototype** | Global single-canvas di `localStorage` (bukan per workspace/SQLite), demo card hardcoded, coretan tidak bisa dihapus satu per satu. |
| **Version History & Diff** | `VersionHistoryModal.tsx`, `repository.rs` | **Sebagian** | Snapshot tersimpan di SQLite; diff berbasis `Set` salah pada baris duplikat; restore lupa `blocks` & `links`. |
| **Export & Import (MD, HTML, PDF, JSON)** | `ExportImportModal.tsx`, `export-import.ts` | **Rusak / Sebagian** | Checkbox `includeAttachments` no-op; `tiptapDocToMarkdown` salah baca atribut Math & Mermaid; JSON import buang database/tag/snapshot/hierarki. |
| **Global FTS5 Search & Command Palette** | `GlobalSearchModal.tsx`, `CommandPalette.tsx` | **Matang (Inti)** | Pencarian SQLite FTS5 + fallback `LIKE` ter-escape aman; Command Palette belum debounce query FTS5. |
| **Daily Journal, Collections & Templates** | `Sidebar.tsx`, `CollectionsView.tsx`, `TemplateGalleryModal.tsx` | **Sebagian** | Bug tanggal UTC (`toISOString`), inkonsistensi ikon `📅` vs `calendar`, custom template hanya di `localStorage`. |
| **Trash & Restore** | `TrashView.tsx`, `repository.rs` | **Sebagian** | Restore & bulk work, tapi bulk delete tanpa konfirmasi & klaim "auto-delete 30 hari" fiktif. |
| **Settings (Tema, Aksen, Tipografi)** | `WorkspaceShell.tsx`, `theme.ts` | **Prototype** | UI solid & bersih, namun seluruh preferensi hilang saat app ditutup (tidak disimpan ke SQLite/`localStorage`). |

### 5 Alur Kritis yang Diaudit Mendalam
1. **Alur 1:** Membuat catatan → mengetik blok + media/mermaid/math → auto-save → pindah halaman/tutup aplikasi → buka ulang.
2. **Alur 2:** Membuat/mengonversi halaman ke Database → edit sel/Timeline/Board → tambah properti (`Relation`, `Rollup`, `Formula`) → ganti ikon/nama → tutup & buka ulang.
3. **Alur 3:** Menautkan halaman (`[[WikiLink]]` / Graph View / Unlinked Mentions) → edit salah satu halaman → hapus halaman ke Trash → cek Backlinks & Sidebar.
4. **Alur 4:** Snapshot Version History → Restore → Export Workspace JSON Backup → Import kembali ke workspace baru.
5. **Alur 5:** Ganti Tema/Aksen/Scale → Beralih Workspace → Tutup & buka ulang aplikasi Windows NSIS.

---

## 5. Penyesuaian Checklist (Fase 0)

### a. Item Checklist yang Dilewati (beserta Alasan)
- **Auth Server-Side, Session Cookie/JWT, CSRF, SSRF, Multi-Tenant RBAC (Dimensi G):** Dilewati (`N/A`) karena Notme adalah aplikasi desktop single-user 100% local-first tanpa server HTTP, tanpa autentikasi pengguna, dan tanpa fitur fetch URL server-side.
- **SEO, PWA/Service Worker, CDN Caching, Rate Limiting API, Migrasi DB Cloud (Dimensi E/F/G):** Dilewati (`N/A`) karena aset dibundel lokal di dalam binary Tauri dan tidak ada API publik yang melayani trafik eksternal.
- **Mobile Store Policy, Baterai Seluler, RTL Locale (Dimensi C/F/K):** Dilewati sebagian (`N/A`) karena target rilis eksplisit hanya Windows x64 (`tauri.conf.json`), walaupun layout responsif pada ukuran jendela desktop minimum (`900x600`) tetap diaudit.

### b. Item Khusus Platform yang Ditambahkan (Tauri v2 + Windows x64 + SQLite + TipTap)
- **Tauri Capabilities & CSP:** Pemeriksaan `capabilities/default.json`, `tauri.conf.json` (`csp: null`), izin `fs:default` / `dialog:default`, dan risiko XSS pada WebView2 dengan akses IPC.
- **Custom Frameless Titlebar & Window State:** Sinkronisasi status maximize awal (`maximized: true` vs state React), drag region, dan perilaku close saat ada save tertunda.
- **SQLite Concurrency, WAL, FTS5 & Blob Bloat:** Perilaku pool `Mutex` + `Condvar`, ukuran `content_json` ketika menyimpan media base64, sinkronisasi indeks FTS5 saat update/trash/restore.
- **Offline-First Purity:** Deteksi panggilan jaringan eksternal tak terduga (`fonts.googleapis.com`) dan persistensi lokal tanpa WebView cache loss.
- **NSIS Windows Installer & Distribusi:** Signing Authenticode, terjemahan NSIS (`Indonesian`), auto-updater, dan struktur bundle Vite (`dist/` 429 file).

### c. Bobot Dimensi (Total = 100%)
Untuk aplikasi *Local-First Knowledge Workspace* desktop yang mengklaim menjadi "rumah catatan & database" pengguna:
- **A. Workflow & Kematangan Fungsional (15%)** & **H. Keandalan & Integritas Data (15%)** diberi bobot tertinggi bersama **G. Keamanan (12%)** dan **B. UX (10%)** / **E. Performa (10%)**, karena kehilangan data, korupsi relasi, dan XSS di WebView Tauri adalah cacat fatal pada aplikasi catatan pribadi.

| Dimensi | Bobot | Alasan Penentuan Bobot |
| :--- | :---: | :--- |
| A. Workflow & Kematangan Fungsional | 15% | Menentukan apakah puluhan fitur benar-benar bekerja tuntas atau sekadar demo. |
| B. UX | 10% | Efisiensi navigasi, error recovery, dan kejujuran status penyimpanan sangat krusial. |
| C. UI & Desain Visual | 7% | Konsistensi visual & responsivitas jendela desktop `900x600` ke atas. |
| D. Aksesibilitas | 6% | Keyboard-first workflow untuk power user & kepatuhan dasar WCAG. |
| E. Performa | 10% | Klaim utama Notme adalah "instant"; bundle Shiki & base64 di SQLite sangat berdampak. |
| F. Kompatibilitas & Integrasi | 7% | Kontrak IPC Tauri ↔ Rust, portabilitas ekspor/impor, dan isolasi workspace. |
| G. Keamanan | 12% | CSP WebView, sanitasi SVG/HTML dari impor/Mermaid, serta keamanan IPC & SQLite. |
| H. Keandalan & Penanganan Error | 15% | Aplikasi catatan lokal wajib zero data-loss, atomik, dan tahan crash. |
| I. Arsitektur & Kualitas Kode | 6% | Menghindari state split-brain, duplikasi, dan ketergantungan kode rapuh. |
| J. Testing & Observabilitas | 6% | Ketiadaan test di runtime Tauri nyata & logging crash adalah blind spot besar. |
| K. Build, Rilis & Distribusi | 4% | Signing Windows SmartScreen, updater, dan efisiensi ukuran bundle. |
| L. Dokumentasi, Legal & Dukungan | 2% | Lisensi pihak ketiga, dokumentasi pengguna, dan transparansi data lokal. |

---

## 6. Scorecard Keseluruhan

| Dimensi | Bobot | Skor Awal (2026-12-05) | Skor Ulang (2026-12-06) | Status Terkini | Grafik Skor | Catatan Evaluasi Pasca-Tahap 1–4B |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| **A. Workflow & Kematangan** | 15% | 4.5 | **9.0** | ✅ Siap | `█████████░` | Seluruh alur inti + reparenting Sidebar (`Pindahkan ke...`), DB `kind`, LCS diff, formula parser, tanpa stub/dummy. |
| **B. UX** | 10% | 6.0 | **9.0** | ✅ Siap | `█████████░` | Error toast seragam, cooldown double-click, konfirmasi Trash + retensi 30 hari, label jujur, debounce `Ctrl+K`. |
| **C. UI & Desain Visual** | 7% | 7.5 | **9.0** | ✅ Siap | `█████████░` | Drawer Inspector `<1024px`, overlay `Buka` tabel, `CodeBlock` scroll sinkron, `GalleryView` adaptif Dark Mode. |
| **D. Aksesibilitas** | 6% | 5.0 | **9.0** | ✅ Siap | `█████████░` | Kanban drag handle terpisah, `focus-within:opacity-100`, `reduced-motion`, & audit WCAG DOM (Light/Dark/`900×600`) lulus (`test_stage15`). |
| **E. Performa** | 10% | 5.0 | **9.5** | ✅ Siap | `██████████` | Lazy modal & module (`DatabaseView`, `ChartView`, Graph, Showcase), asset `$APPDATA/assets/` + GC, benchmark 1.000 hal (`update p95=3.91 ms`, `FTS5 p95=4.61 ms`). |
| **F. Kompatibilitas & Integrasi** | 7% | 4.5 | **9.0** | ✅ Siap | `█████████░` | Ekspor AST MD/HTML penuh (`includeAttachments`), full JSON backup/restore, `date-fns` lokal, kontrak `PatchField` & Graph dua arah. |
| **G. Keamanan** | 12% | 4.5 | **8.5** | ✅ Siap | `█████████░` | Strict CSP, `@fontsource` lokal, `dompurify`, validasi URL/ekstensi/JSON backend. Pemindaian `cargo audit` daring perlu dijalankan di CI. |
| **H. Keandalan & Error** | 15% | 4.0 | **9.5** | ✅ Siap | `██████████` | Flush auto-save, restore atomik, `DbPool` timeout 10s, graceful startup, cycle guard, purge orphan assets saat delete permanen. |
| **I. Arsitektur & Kualitas Kode** | 6% | 6.5 | **9.0** | ✅ Siap | `█████████░` | SQLite `002` + `kv_store` sumber tunggal, `toPageSummary` terpusat, `NotmeTitlebar` sync `isMaximized`, nol warning `clippy`. |
| **J. Testing & Observabilitas** | 6% | 4.0 | **8.5** | ✅ Siap | `█████████░` | **44/44 pytest** (Playwright + WCAG + reparenting), **10/10 cargo test** (+ benchmark), `tauri-plugin-log`; tinggal `tauri-driver` native Windows. |
| **K. Build, Rilis & Distribusi** | 4% | 5.5 | **8.0** | ⚠️ Pra-GA | `████████░░` | CI GitHub, `vite build`, `clippy`, panduan rilis di `README.md` siap; menunggu sertifikat Authenticode & `tauri-plugin-updater` key/endpoint. |
| **L. Dokumentasi, Legal & Dukungan** | 2% | 5.5 | **9.5** | ✅ Siap | `██████████` | `LICENSE` (MIT), `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md`, panduan path SQLite/backup/log di `README.md` & Pengaturan. |
| **SKOR KESELURUHAN BERBOBOT** | **100%** | **5.0 / 10** | **9.0 / 10** *(9.00)* | **✅ PRE-GA** | `█████████░` | **Seluruh perbaikan kode & suite uji lulus 100%; tersisa prasyarat sertifikat signing & uji installer di VM bersih.** |

*(Formula bobot skor ulang: `9.0×0.15 + 9.0×0.10 + 9.0×0.07 + 9.0×0.06 + 9.5×0.10 + 9.0×0.07 + 8.5×0.12 + 9.5×0.15 + 9.0×0.06 + 8.5×0.06 + 8.0×0.04 + 9.5×0.02 = 8.995` → **9.0 / 10**).*

---

## 7. Audit Detail per Dimensi (A–L)

### A. Workflow & Kematangan Fungsional
**Skor: `4.5 / 10` — ❌ Belum Siap**

- **Ringkasan Kondisi:** Fitur permukaan sangat luas, namun sebagian besar hanya menangani *happy path* dan menyimpan asumsi rapuh yang pecah pada pemakaian nyata sehari-hari.
- **Yang Sudah Baik:** Navigasi multi-tab + split-pane + Command Palette (`Ctrl+K`) + 59 slash commands + Daily Journal terasa cepat saat berjalan normal; Trash mendukung *undo toast*.
- **Temuan Terkait:** `F-01`, `F-02`, `F-03`, `F-04`, `F-07`, `F-10`, `F-11`, `F-12`, `F-13`, `F-19`.
- **Checklist Item per Item:**
  - Alur dasar buat/edit/cari halaman: ⚠️ Sebagian (ketikan hilang bila pindah halaman <350 ms — `F-01`).
  - Edge case pembatalan, aksi ganda, & penghapusan: ❌ Gagal (double-click buat halaman/workspace ganda; hapus cover tidak bekerja di Rust — `F-11`, `F-15`).
  - Undo/redo & pemulihan sesi: ❌ Gagal (tab terbuka, posisi scroll, tema, preferensi view hilang tiap restart — `F-04`; `moveActiveBlock` merusak seleksi — `F-13`).
  - Default cerdas vs data dummy: ❌ Gagal (setiap database baru otomatis diisi 6 baris proyek fiktif "Rina/Dika/Sari" — `F-03`; Infinite Canvas selalu boot dengan 4 kartu demo — `F-04`).
  - Fitur setengah jadi / placeholder: ❌ Gagal (`Relation` & `Rollup` hanya input teks biasa; `includeAttachments` no-op; auto-hapus 30 hari di Trash fiktif — `F-07`, `F-10`).
- **Kesimpulan:** Belum siap. Perlu pemangkasan/penyelesaian fitur setengah jadi dan perbaikan siklus hidup state sebelum layak dipakai harian.

---

### B. UX (User Experience)
**Skor: `6.0 / 10` — ❌ Belum Siap**

- **Ringkasan Kondisi:** Struktur navigasi bergaya Linear/Notion cukup intuitif, tetapi inkonsistensi label, feedback error yang hilang, dan janji palsu di UI menurunkan kepercayaan pengguna.
- **Yang Sudah Baik:** Bahasa Indonesia konsisten dan natural, toast aksi dengan tombol "Urungkan" saat memindahkan halaman ke sampah, indikator auto-save `Menyimpan...` / `Tersimpan`, serta empty state bagus di Trash & Collections.
- **Temuan Terkait:** `F-04`, `F-07`, `F-10`, `F-12`, `F-14`, `F-15`, `F-16`, `F-19`.
- **Checklist Item per Item:**
  - Kejelasan status & aksi tersedia: ⚠️ Sebagian (halaman database kehilangan tombol favorit/hapus/breadcrumb — `F-03`; ikon Inspector di layar <1024px tidak membuka apa pun — `F-14`).
  - Feedback loading, progress, sukses, gagal: ❌ Gagal (hanya `NotmeEditor`, `ExportImportModal`, `TemplateGalleryModal`, `VersionHistoryModal` yang punya loading/error feedback; mutasi di `Sidebar`, `PageView`, `DatabaseView`, `TrashView` diam saat gagal — `F-15`).
  - Pesan error manusiawi: ❌ Gagal (error Rust `NotmeError::NotFound("Page ...")` / `Database error: ...` bocor langsung jika tampil).
  - Kejujuran UI & terminologi: ❌ Gagal (`"Reset Scale (100%)"` malah mengeset `120%`; `"dihapus permanen otomatis setelah 30 hari"` tidak ada; badge `"SQLite WAL · FTS5"` membocorkan jargon DB di titlebar — `F-07`, `F-14`).
  - Kontrol pengguna & preferensi tersimpan: ❌ Gagal (preferensi tidak tersimpan lintas sesi — `F-04`; bulk delete Trash tanpa konfirmasi — `F-07`).
- **Kesimpulan:** Belum siap.

---

### C. UI & Desain Visual
**Skor: `7.5 / 10` — ⚠️ Hampir Siap**

- **Ringkasan Kondisi:** Ini adalah dimensi terkuat Notme. Token warna, tipografi, radius, elevasi, Light/Dark mode, 4 warna aksen, dan kurva animasi *zero-bounce* diterapkan secara disiplin.
- **Yang Sudah Baik:** Tidak ada elemen HTML mentah di `features/`, kontras token Light/Dark terukur dengan baik, `NotmeModal` & `NotmeCommand` rapi.
- **Temuan Terkait:** `F-04`, `F-13`, `F-14`, `F-16`.
- **Checklist Item per Item:**
  - Konsistensi design system & token: ✅ Lulus (konsisten di `tokens.css` & `src/components/ui/*`).
  - Alignment & layout: ⚠️ Sebagian (pada `TableView`, tombol `Buka` ber-`opacity-0` tetap memakan lebar sel sehingga teks NAMA terpotong seperti terlihat di `docs/screenshots/03-database-table.png` — `F-14`).
  - Responsif pada ukuran minimum jendela (`900x600`): ❌ Gagal (`PageInspectorRail` hilang total di `<1024px`; `DatabaseView` toolbar 8 tab + 5 tombol padat dan membungkus canggung — `F-14`).
  - Kualitas animasi & state komponen: ⚠️ Sebagian (`Exit` animation di `NotmeDropdown`/`NotmePopover`/`NotmeContextMenu` tidak jalan karena portal Radix langsung unmount tanpa `AnimatePresence`; `CodeBlockView` desync saat scroll horizontal — `F-13`).
  - Dark/Light mode & aksen: ⚠️ Sebagian (komponen teks editor/callout & `GalleryView` `COVER_PALETTES` memakai warna pastel terang hardcoded `#EEEDFD`/`#FEF3C7` yang kontrasnya janggal di Dark Mode).
- **Kesimpulan:** Hampir siap, butuh polesan responsif 900px, Dark Mode pada Gallery, dan perbaikan layout sel tabel.

---

### D. Aksesibilitas
**Skor: `5.0 / 10` — ❌ Belum Siap**

- **Ringkasan Kondisi:** Penggunaan Radix UI memberi baseline fokus dan ARIA yang baik pada modal/dropdown/select, namun pola *hover-only UI* dan kustomisasi drag-and-drop merusak aksesibilitas keyboard dan sentuh.
- **Yang Sudah Baik:** `aria-label` pada sebagian besar tombol ikon, `focus-visible` ring di token `--notme-accent-ring`, `forced-colors: active` media query di `tokens.css:166-174`, `MotionConfig reducedMotion="user"`.
- **Temuan Terkait:** `F-16`.
- **Checklist Item per Item:**
  - Navigasi keyboard penuh & indikator fokus: ❌ Gagal (10+ tombol hapus/tambah di editor, kalender, timeline, kanban, dan close tab memakai `opacity-0 group-hover:opacity-100` tanpa `focus-within` atau visibilitas tetap — `F-16`).
  - Semantik & ARIA: ❌ Gagal (`KanbanCard` di `BoardView.tsx:53` menumpuk `role="button"` sortable + `onClick` + child `<NotmeButton>`; `NotmeEditor.tsx:515` memakai `<span role="button" tabIndex={0}>` tanpa `onKeyDown` — `F-16`).
  - Kontras WCAG AA & warna tidak berdiri sendiri: ⚠️ Sebagian (badge & status umumnya jelas, kecuali status warna kanban/kalender dan tombol `TrashView` / `PageTagPicker` dengan ikon kecil `h-4 w-4` < 24px target minimum).
  - Reduced motion: ⚠️ Sebagian (Framer Motion menghormati `reducedMotion="user"`, namun kelas CSS `transition-*`, `animate-spin` tidak dilindungi `@media (prefers-reduced-motion: reduce)` di `globals.css`).
- **Kesimpulan:** Belum siap.

---

### E. Performa
**Skor: `5.0 / 10` — ❌ Belum Siap**

- **Ringkasan Kondisi:** Optimasi sebelumnya memangkas chunk entry `index.js`, namun memicu ledakan ratusan chunk Shiki dan membiarkan bottleneck I/O paling parah tetap hidup: base64 media raksasa di JSON SQLite dan cell edit tanpa debounce.
- **Yang Sudah Baik:** SQLite WAL mode + connection pool (4 koneksi), lazy-loading `GraphAndCanvasWorkspace`, debounce 120ms pada Shiki & `GlobalSearchModal`, batching fetch saat ekspor JSON.
- **Temuan Terkait:** `F-02`, `F-09`, `F-15`, `F-19`.
- **Checklist Item per Item:**
  - Startup & ukuran bundle: ❌ Gagal (`dist/` berisi **429 file** senilai **16.3 MB** karena `import("shiki")` mem-bundle seluruh bahasa/tema ke WebView; `vendor-flow-charts` 688 KB — `F-09`).
  - Responsivitas UI & render ulang: ❌ Gagal (mengetik di `TableView`/`DatabaseRowModal` menembak `upsertDatabaseRow` + `invalidateQueries` tiap keystroke — `F-06`; `CommandPalette` search tanpa debounce — `F-19`; `DesignSystemShowcase` 14.8 KB terbawa ke bundle utama).
  - I/O & Skalabilitas data 10x–100x: ❌ Gagal (media hingga 8 MB + cover tak terbatas disimpan sebagai base64 `data:` URI di `pages.content_json`, lalu disalin lagi ke `blocks.content_json` tiap 350ms dan ke `snapshots.content_json` tiap snapshot — `F-02`, `F-09`).
  - Metrik yang WAJIB diukur (belum diukur): Cold-start Tauri ke interactive (<800ms), RSS memori saat idle & setelah memuat 10 gambar 5 MB + 500 halaman, latensi FTS5 p95 pada 5.000 halaman, dan waktu ekspor JSON workspace berisi 500 halaman.
- **Kesimpulan:** Belum siap untuk workspace jangka panjang dengan media dan ratusan/ribuan catatan.

---

### F. Kompatibilitas & Integrasi
**Skor: `4.5 / 10` — ❌ Belum Siap**

- **Ringkasan Kondisi:** Integrasi antar-modul (Editor ↔ Graph ↔ Database ↔ Export/Import ↔ Rust SQLite) mengalami banyak kebocoran kontrak. Selain itu, seluruh UI diuji hanya di mock browser, bukan bridge Tauri asli.
- **Yang Sudah Baik:** Tipe TypeScript di `tauri-api.ts` konsisten dengan struct serde `#[serde(rename_all = "camelCase")]` di `models/mod.rs`.
- **Temuan Terkait:** `F-02`, `F-04`, `F-08`, `F-10`, `F-11`, `F-12`.
- **Checklist Item per Item:**
  - Kontrak Frontend ↔ Rust Backend: ❌ Gagal (`applyCover(null)` / clear icon gagal di Rust `Option::or` meski lulus di mock JS — `F-11`).
  - Interoperabilitas Export/Import: ❌ Gagal (ekspor MD salah baca atribut Math/Mermaid & abaikan blok kustom; HTML parser regex rusak; JSON import membuang DB, tag, link, snapshot, hierarki — `F-04`, `F-10`).
  - Konsistensi antar modul: ❌ Gagal (Graph & Unlinked Mentions tidak sinkron dengan `NotmeEditor`; perubahan tema/workspace tidak tersinkronisasi — `F-02`, `F-07`).
  - Locale & Timezone: ❌ Gagal (`toISOString().slice(0, 10)` di 6 file memakai UTC, menyebabkan jurnal harian bergeser 1 hari pada dini hari WIB UTC+7 — `F-12`).
  - Kompatibilitas OS/Runtime: ❓ Perlu Verifikasi (baru Windows x64 yang ditargetkan; perilaku `a.download` data-URI di WebView2 untuk lampiran `EmbedView` perlu uji langsung di Tauri runtime).
- **Kesimpulan:** Belum siap.

---

### G. Keamanan
**Skor: `4.5 / 10` — ❌ Belum Siap**

- **Ringkasan Kondisi:** Meskipun backend SQLite menggunakan parameterized query (`rusqlite::params!`) dan escape wildcard `LIKE`, lapisan WebView Tauri terbuka lebar tanpa CSP dan dengan sanitasi regex HTML/SVG yang bisa ditembus.
- **Yang Sudah Baik:** Semua query SQLite terparameterisasi (bebas SQL injection klasik), wildcard `LIKE` di-escape dengan `ESCAPE '\'`, impor JSON membatasi ukuran 10 MB & 2.000 halaman, dan tidak ada secret hardcoded.
- **Temuan Terkait:** `F-05`, `F-09`, `F-11`, `F-17`.
- **Checklist Item per Item:**
  - CSP & Sandboxing WebView Tauri: ❌ Gagal (`"csp": null` di `tauri.conf.json:28` — bila terjadi XSS melalui file impor/Mermaid/plugin DOM, skrip mendapat akses penuh ke `window.__TAURI_INTERNALS__` termasuk `fs:default`! — `F-05`).
  - Sanitasi Output & XSS: ❌ Gagal (`MermaidView` memakai sanitasi regex rapuh + `dangerouslySetInnerHTML`; `PageView` menerima sembarang string `coverUrl` termasuk URL eksternal atau payload ke `backgroundImage: url(...)` tanpa validasi skema aman — `F-05`).
  - Validasi Input di Backend Rust: ⚠️ Sebagian (`repository.rs` hanya mengecek nama kosong di workspace/tag; tidak ada batas panjang/ukuran payload JSON atau validasi JSON valid pada `content_json`/`schema_json`/`properties_json` — `F-11`).
  - Privasi & Jaringan Offline: ❌ Gagal (`index.html:11-14` menghubungi `https://fonts.googleapis.com` di setiap peluncuran aplikasi "100% local-first" — `F-05`).
  - Least Privilege Tauri Capabilities: ⚠️ Sebagian (`capabilities/default.json` memuat `fs:default` dan `dialog:default`; meski Tauri v2 membatasi scope FS secara default ke path dari dialog, cakupan permission belum diaudit ketat untuk produksi).
  - Enkripsi At-Rest & Integritas Update: ❌ Gagal (SQLite plaintext, belum ada mekanisme update bertanda tangan — `F-17`).
- **Model Ancaman Realistis:** Penyerang tidak perlu akses jaringan ke app; cukup mengirimkan file `.md` atau `.json` backup berisi payload Mermaid/SVG berbahaya yang diimpor korban, atau membujuk pengguna menempelkan konten berbahaya sehingga mengeksekusi JS di WebView tanpa CSP dan memanggil IPC `fs`/`tauri` lokal.
- **Kesimpulan:** Belum siap.

---

### H. Keandalan & Penanganan Error
**Skor: `4.0 / 10` — ❌ Belum Siap**

- **Ringkasan Kondisi:** Dimensi terlemah. Mekanisme simpan ter-debounce rentan data loss, beberapa operasi menulis ulang data satu sama lain, error ditelan atau tidak ditangani di UI, dan pool SQLite tidak punya timeout.
- **Yang Sudah Baik:** `NotmeErrorBoundary` global tersedia di `App.tsx`, `NotmeEditor` sudah memiliki `try/catch` auto-save, operasi multi-statement di Rust memakai `conn.transaction()`, SQLite memakai WAL + `busy_timeout = 5000`.
- **Temuan Terkait:** `F-01`, `F-02`, `F-03`, `F-06`, `F-07`, `F-11`, `F-15`.
- **Checklist Item per Item:**
  - Zero data-loss saat navigasi/tutup app: ❌ Gagal (`NotmeEditor` membatalkan timer 350ms pada unmount — `F-01`).
  - Konsistensi & Transaksionalitas Data: ❌ Gagal (`TimelineView` double `onUpdateCell` race condition — `F-06`; `restore_snapshot` lupa `blocks`/`links` — `F-02`; `trash_page` bikin child orphan; `move_page` izinkan siklus `A -> B -> A` — `F-07`).
  - Error Handling Konsisten di Frontend: ❌ Gagal (puluhan handler `async` di `Sidebar`, `PageView`, `DatabaseView`, `TrashView`, `CommandPalette` tanpa `try/catch` dan tanpa rollback — `F-15`).
  - Pool & Startup Resilience di Rust: ❌ Gagal (`DbPool::acquire` blocking tanpa timeout di `Condvar::wait`; `lib.rs` langsung panic via `.expect()` jika `app_data_dir` atau migrasi gagal — `F-15`).
  - Backup & Pemulihan Pasca-Crash: ⚠️ Sebagian (SQLite WAL tahan crash OS, tetapi belum ada auto-backup file `.db` sebelum migrasi skema baru).
- **Kesimpulan:** Belum siap. Wajib diperbaiki sebelum ada pengguna menyimpan catatan penting.

---

### I. Arsitektur & Kualitas Kode
**Skor: `6.5 / 10` — ❌ Belum Siap**

- **Ringkasan Kondisi:** Struktur direktori fitur rapi dan TypeScript strict dipatuhi, namun muncul gejala *split-brain architecture* akibat penambahan fitur cepat di tahap akhir (SQLite vs `localStorage` vs Zustand non-persisted vs tabel `blocks` write-only).
- **Yang Sudah Baik:** Pemisahan `components/ui`, `features/*`, `stores/*`, `src-tauri/src/{commands,db,models}`, `tsc --noEmit` nol error, `cargo clippy -- -D warnings` nol warning.
- **Temuan Terkait:** `F-02`, `F-04`, `F-18`.
- **Checklist Item per Item:**
  - Single Source of Truth State: ❌ Gagal (data tersimpan terpencar di SQLite, `localStorage` 4 key terpisah, dan Zustand memory-only — `F-04`; tabel `blocks` ditulis tiap 350ms tapi tidak pernah dibaca — `F-18`).
  - Duplikasi Logika: ❌ Gagal (mapping `Page` → `PageSummary` diulang di 8 tempat; helper tanggal UTC diulang di 6 tempat; helper JSON parse duplikat — `F-12`, `F-18`).
  - Dead Code & Pemisahan Environment: ⚠️ Sebagian (`DesignSystemShowcase.tsx` ter-bundle di produksi; folder arsip referensi 82 MB berada di root workspace — `F-18`).
  - File Raksasa: ⚠️ Sebagian (`repository.rs` 1.105 baris, `SlashCommandMenu.tsx` 1.099 baris, `InfiniteCanvasView.tsx` 1.014 baris — perlu dipecah per domain/komponen).
- **Kesimpulan:** Belum siap; butuh konsolidasi sumber kebenaran data dan ekstraksi utilitas bersama.

---

### J. Testing & Observabilitas
**Skor: `4.0 / 10` — ❌ Belum Siap**

- **Ringkasan Kondisi:** Meski memiliki 10 file test Playwright dan 3 unit test Rust yang lulus saat dijalankan eksplisit, pengujian memiliki *blind spot* raksasa: 0% jalur IPC Tauri + SQLite diuji E2E, dan konvensi pytest rusak.
- **Yang Sudah Baik:** `cargo test` menguji migrasi idempoten, CRUD, FTS5, backlinks, snapshots, dan tags di SQLite in-memory; Playwright mengecek `console.error` & `pageerror` di mock mode.
- **Temuan Terkait:** `F-08`, `F-17`.
- **Checklist Item per Item:**
  - Cakupan Test Alur Kritis & Regresi (Backend + Desktop): ❌ Gagal (bug nyata seperti `applyCover(null)` gagal di Rust tidak tertangkap karena Playwright hanya menguji mock JS di `tauri-api.ts` — `F-08`, `F-11`).
  - Test Discovery & Portabilitas Test: ❌ Gagal (`pytest tests/` mengoleksi 0 item; `verify_stage10_notion_parity.py:13` punya path absolut `C:\Users\Administrator\.gemini\antigravity\brain\282a01a2-...` — `F-08`).
  - Unit Test Frontend (Store, Formula Engine, Export/Import): ❌ Gagal (0 unit test untuk `databaseEngine.ts`, `export-import.ts`, `useWorkspaceStore.ts`).
  - Logging Terstruktur & Crash Reporting: ❌ Gagal (0 file log di Rust, 0 telemetry/diagnostik export untuk support pengguna — `F-17`).
- **Kesimpulan:** Belum siap. Pengujian saat ini memberi *false sense of security*.

---

### K. Build, Rilis & Distribusi
**Skor: `5.5 / 10` — ❌ Belum Siap**

- **Ringkasan Kondisi:** Installer NSIS 64-bit berhasil dibangun secara lokal (`Notme_0.1.0_x64-setup.exe`, 7.46 MB), tetapi belum memenuhi standar distribusi publik Windows modern.
- **Yang Sudah Baik:** `build installer.bat` menjalankan `bun install` → `typecheck` → `tauri build` dengan rapi dan menyertakan aset ikon/banner NSIS kustom.
- **Temuan Terkait:** `F-05`, `F-09`, `F-17`.
- **Checklist Item per Item:**
  - CI/CD & Build Reproducible: ❌ Gagal (tidak ada `.github/workflows` atau pipeline otomatis; rilis dibuat manual di mesin lokal — `F-17`).
  - Code Signing Windows (Authenticode): ❌ Gagal (tanpa sertifikat signing, Windows Defender SmartScreen memblokir/memperingatkan pengguna saat menjalankan `Notme_0.1.0_x64-setup.exe` — `F-17`).
  - Auto-Updater & Upgrade Aman: ❌ Gagal (tidak ada `tauri-plugin-updater` / endpoint update bertanda tangan — `F-17`).
  - Kualitas Paket & i18n Installer: ⚠️ Sebagian (ada warning terjemahan NSIS `Indonesian` saat build; bundle frontend membawa 429 file termasuk ratusan grammar Shiki yang jarang terpakai — `F-09`, `F-17`).
- **Kesimpulan:** Belum siap untuk distribusi publik (hanya layak untuk pengujian internal).

---

### L. Dokumentasi, Legal & Dukungan
**Skor: `5.5 / 10` — ❌ Belum Siap**

- **Ringkasan Kondisi:** `README.md` ditulis sangat rapi secara visual, namun dokumen legal/lisensi, panduan pengguna, dan transparansi penyimpanan data belum ada.
- **Yang Sudah Baik:** `README.md` lengkap dengan screenshot, daftar tech stack, dan perintah jalankan dev/test/build; `OPTIMIZATION_REPORT.md` mendokumentasikan riwayat optimasi.
- **Temuan Terkait:** `F-14`, `F-17`.
- **Checklist Item per Item:**
  - Dokumentasi Developer & Pengguna: ⚠️ Sebagian (`README.md` bagus untuk developer, tetapi tidak ada panduan pengguna, lokasi penyimpanan `notme.db` di Windows, atau cara backup/migrasi manual; beberapa screenshot di `docs/screenshots` tidak lagi persis sama dengan kode terkini).
  - Lisensi Proyek & Dependensi: ❌ Gagal (tidak ada file `LICENSE` di root; tidak ada `THIRD_PARTY_NOTICES` untuk dependensi MIT/Apache/ISC/MPL/GPL-risk).
  - Kebijakan Privasi & Kepatuhan: ❌ Gagal (aplikasi mengklaim 100% lokal/offline namun memuat Google Fonts dari internet tanpa pemberitahuan privasi — `F-05`).
- **Kesimpulan:** Belum siap untuk rilis publik/komersial/open-source.

---

## 8. Kartu Temuan Lengkap

---

### `[F-01]` Data Loss Saat Berpindah Halaman atau Menutup Aplikasi Sebelum Debounce Auto-Save 350 ms Selesai

- **Dimensi:** A (Workflow & Kematangan), H (Keandalan) | **Severity:** 🔴 Blocker | **Effort:** S | **Status:** Terverifikasi
- **Lokasi / Bukti:** `src/features/editor/NotmeEditor.tsx` (`onUpdate`, baris 379–417), `src/features/workspace/PageView.tsx` (baris 631–632)
- **Kutipan Kode Nyata:**
```tsx
// src/features/editor/NotmeEditor.tsx:380-417
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(async () => {
          // ... updatePage, replacePageBlocks, syncPageLinks
        }, 350);
      },
    },
    [page.id]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      onEditorReady?.(null);
    };
  }, [onEditorReady]);
```
- **Penjelasan & Akar Masalah:** Timer debounce simpan (`saveTimerRef.current`) langsung dibatalkan (`clearTimeout`) di cleanup `useEffect` tanpa mengeksekusi penyimpanan yang tertunda (*flush*). Selain itu, `useEditor(..., [page.id])` menghancurkan instance editor saat `page.id` berubah, dan tidak ada listener `beforeunload` atau event tutup jendela Tauri untuk menunggu save terakhir.
- **Dampak & Skenario Kegagalan:** Pengguna mengetik paragraf penting lalu langsung klik halaman lain di sidebar atau menutup tab/aplikasi dalam waktu <350 ms. Indikator sempat menampilkan `"Menyimpan..."`, lalu halaman tertutup dan seluruh ketikan terakhir hilang permanen tanpa peringatan.
- **Rekomendasi Perbaikan:**
  1. Ekstrak fungsi `flushPendingSave()` yang menyimpan snapshot dokumen/editor terakhir secara sinkron ke antrean simpan sebelum timer dibersihkan.
  2. Panggil `flushPendingSave()` saat cleanup `page.id` berubah/unmount, dan daftarkan `window.addEventListener("beforeunload", ...)` serta `tauriWindow.onCloseRequested(...)` untuk memastikan penyimpanan tuntas sebelum jendela ditutup.
  - **Usulan kode:**
```tsx
// Usulan: simpan referensi payload kotor & flush saat unmount
const pendingFlushRef = useRef<(() => Promise<void>) | null>(null);
// Di dalam onUpdate: set pendingFlushRef.current = () => persistDoc(ed.getJSON(), ed.getText(), ...);
// Di dalam useEffect cleanup:
return () => {
  if (saveTimerRef.current) {
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null;
    void pendingFlushRef.current?.();
  }
};
```
- **Risiko Regresi & Mitigasi:** Risiko race condition antara flush halaman lama dan load halaman baru di React Query; mitigasi dengan meng-capture `pageId` target di closure `persistDoc` dan hanya memanggil `onSaveStatusChange` jika komponen masih ter-mount pada `pageId` yang sama.
- **Definition of Done & Cara Verifikasi:** Ketik teks di Halaman A, segera klik Halaman B dalam <100 ms, lalu kembali ke Halaman A; seluruh teks harus tetap ada di SQLite. Verifikasi juga penutupan tab & jendela Tauri.
- **Dependensi:** Berkaitan dengan `F-02`, `F-15`.

---

### `[F-02]` Split-Brain Data antara `pages.content_json`, Tabel `blocks`, Tabel `links`, dan `snapshots`

- **Dimensi:** A (Workflow), F (Integrasi), H (Keandalan), I (Arsitektur) | **Severity:** 🔴 Blocker | **Effort:** M | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src-tauri/src/db/repository.rs` (`replace_page_blocks`: 396–439; `restore_snapshot`: 713–735)
  - `src/features/editor/NotmeEditor.tsx` (baris 120–137, 387–396)
  - `src/features/graph/KnowledgeGraphView.tsx` (`handleConnect`: 293–329; `deleteWikiEdgeById`: 331–357)
  - `src/features/workspace/PageView.tsx` (`handleLinkMention`: 291–297)
- **Kutipan Kode Nyata:**
```rust
// src-tauri/src/db/repository.rs:713-735
pub fn restore_snapshot(conn: &Connection, snapshot_id: &str) -> NotmeResult<Page> {
    // ... ambil snap
    update_page(
        conn,
        UpdatePageInput {
            id: snap.page_id,
            title: Some(snap.title),
            icon: None,
            cover_url: None,
            is_favorite: None,
            content_json: Some(snap.content_json),
            plain_text: Some(snap.plain_text),
        },
    )
}
```
```ts
// src/features/workspace/PageView.tsx:291-297
  const handleLinkMention = async (sourcePage: PageSummary) => {
    if (!page) return;
    await tauriApi.syncPageLinks(page.workspaceId, sourcePage.id, [
      { targetPageId: page.id, linkText: page.title },
    ]);
    void queryClient.invalidateQueries({ queryKey: ["backlinks", page.id] });
  };
```
- **Penjelasan & Akar Masalah:** Tidak ada *Single Source of Truth* untuk relasi blok dan wiki-link.
  1. `restore_snapshot` hanya memperbarui tabel `pages`, membiarkan tabel `blocks`, indeks FTS5 blok, dan tabel `links` berisi data versi sebelum restore (basi).
  2. `KnowledgeGraphView` menambah/menghapus baris di `links` secara langsung tanpa menyentuh `pages.content_json`. Begitu user mengedit `sourcePage` di `NotmeEditor`, `extractWikiLinks(docJson)` menimpa ulang seluruh `links` milik `sourcePage` dan menghancurkan perubahan yang dibuat di Graph.
  3. `handleLinkMention` memanggil `syncPageLinks` dengan array berisi **1 target saja**, yang menjalankan `DELETE FROM links WHERE source_page_id = ?1` di Rust (`repository.rs:452`), **menghapus seluruh tautan lain** milik `sourcePage`!
  4. `NotmeEditor` mengirim blok tanpa ID stabil sehingga `replace_page_blocks` menghapus dan membuat ulang UUID semua blok di SQLite setiap 350 ms.
- **Dampak & Skenario Kegagalan:** User membuat koneksi antar catatan di Knowledge Graph atau lewat tombol "Tautkan" pada Unlinked Mentions; saat mengedit sedikit saja catatan sumber, seluruh koneksi Graph mendadak lenyap. Restore snapshot menampilkan blok lama di pencarian FTS5.
- **Rekomendasi Perbaikan:**
  1. Jadikan `pages.content_json` + operasi terpadu di backend Rust sebagai sumber kebenaran, atau buat mekanisme sinkronisasi dua arah: setiap koneksi yang dibuat/dihapus di Graph juga menyisipkan/menghapus node `wikiLink` (atau bagian "Related Links") pada `content_json` halaman sumber, atau pisahkan kolom/tabel `manual_links` vs `inline_links` agar tidak saling menimpa.
  2. Pada `restore_snapshot`, parse `content_json` atau delegasikan re-index `blocks` & `links` dalam transaksi SQLite yang sama.
  3. Pada `handleLinkMention`, baca halaman sumber dan tambahkan tautan tanpa menghapus tautan yang sudah ada.
- **Risiko Regresi & Mitigasi:** Mengubah `content_json` dari luar editor saat halaman terbuka di tab lain dapat menimpa draft editor; wajib lakukan lewat cache React Query + trigger reload editor bila `updatedAt` berubah.
- **Definition of Done & Cara Verifikasi:** Uji alur: buat link di Graph → edit teks di halaman sumber → pastikan link Graph tetap ada; restore snapshot → cari kata yang hanya ada di snapshot lama dan kata yang dihapus via FTS5 → hasil pencarian akurat.
- **Dependensi:** `F-01`, `F-18`.

---

### `[F-03]` Deteksi Halaman Database Rapuh (Berbasis Judul/Ikon) & Injeksi Data Dummy Otomatis

- **Dimensi:** A (Workflow), H (Keandalan), I (Arsitektur) | **Severity:** 🔴 Blocker | **Effort:** M | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src/features/workspace/PageView.tsx` (baris 187–192, 321–329)
  - `src/features/database/DatabaseView.tsx` (baris 91–116)
  - `src/features/database/databaseEngine.ts` (baris 347–410)
- **Kutipan Kode Nyata:**
```tsx
// src/features/workspace/PageView.tsx:321-329
  const isDatabasePage = page.title === "Sprint Board" || page.icon === "database";

  if (isDatabasePage) {
    return (
      <div data-testid={`split-pane-${paneRole}`} className="flex h-full min-w-0 flex-1 overflow-hidden">
        <DatabaseView page={page} />
      </div>
    );
  }
```
```tsx
// src/features/database/DatabaseView.tsx:91-116
  const { data: database, isLoading: dbLoading } = useQuery({
    queryKey: ["page-database", page.workspaceId, page.id],
    queryFn: async () => {
      const existing = await tauriApi.listDatabases(page.workspaceId);
      const match = existing.find((d) => d.pageId === page.id || d.title === page.title);
      if (match) return match;

      const created = await tauriApi.createDatabase({ ... });
      const seedRows = getDefaultSprintRows();
      for (let i = 0; i < seedRows.length; i++) { ... }
```
- **Penjelasan & Akar Masalah:** Model data tidak membedakan jenis halaman (`page_kind: "document" | "database"`). `PageView` menebak apakah halaman adalah database hanya dari `title === "Sprint Board"` atau `icon === "database"`. Selain itu, `DatabaseView` menjalankan mutasi `createDatabase` & seeding 6 baris fiktif (`Block editor engine`, `Rina`, `Dika`, `Sari`) di dalam `queryFn` React Query setiap kali tidak menemukan database, dan memakai fallback pencocokan `d.title === page.title`.
- **Dampak & Skenario Kegagalan:**
  1. Jika user membuat catatan biasa berjudul `"Sprint Board"`, editor teks berubah menjadi tabel database.
  2. Jika user mengganti ikon halaman database dari `"database"` ke emoji lain, seluruh database hilang dari UI (walau masih ada di tabel `databases`).
  3. Membuat halaman database baru dari `CommandPalette` ("New database") atau Quick Start selalu memunculkan 6 tugas fiktif sprint milik "Rina/Dika/Sari".
  4. Dua halaman database berjudul sama (`"Database Baru"`) akan saling berbagi database yang sama karena `d.title === page.title`.
  5. Halaman database di `PageView` tidak punya header tombol Favorit, Ekspor, Hapus ke Sampah, maupun Backlinks.
- **Rekomendasi Perbaikan:**
  1. Tambahkan kolom `kind` (`'doc' | 'database'`) pada tabel `pages` di migrasi SQLite v2 (atau cek keberadaan record di tabel `databases` via `pageId`, tanpa fallback `d.title === page.title`).
  2. Pindahkan inisialisasi database baru ke aksi eksplisit (`convertToDatabase` / `createDatabasePage`), dengan opsi "Kosong" vs "Templat Sprint" — jangan auto-seed data dummy ke database baru user di dalam `useQuery`.
  3. Bungkus `DatabaseView` dengan header aksi halaman yang konsisten (breadcrumb, favorit, hapus ke sampah, judul dapat diedit).
- **Risiko Regresi & Mitigasi:** Halaman `"Sprint Board"` hasil seed awal harus dimigrasi dengan `kind = 'database'` dan `DatabaseDef` yang dibuat eksplisit saat `seed_default_data`.
- **Definition of Done & Cara Verifikasi:** Buat dua database berjudul sama -> terpisah; ubah ikon database -> tetap menjadi database; buat database kosong -> 0 baris dummy; beri judul dokumen biasa `"Sprint Board"` -> tetap dokumen teks.
- **Dependensi:** `F-04`, `F-06`.

---

### `[F-04]` Preferensi Aplikasi Tidak Persisten & Backup/Restore JSON Membuang Hampir Seluruh Metadata Workspace

- **Dimensi:** A (Workflow), F (Integrasi), H (Keandalan), I (Arsitektur) | **Severity:** 🔴 Blocker | **Effort:** M | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src/stores/useWorkspaceStore.ts` (baris 83–114, 336–371)
  - `src-tauri/src/db/migrations.rs` (baris 21–22)
  - `src/lib/export-import.ts` (baris 190–210, 321–339)
  - `src/features/graph/InfiniteCanvasView.tsx` (baris 264, 540)
  - `src/features/editor/nodes/EmbedView.tsx` (baris 19, 37)
  - `src/lib/templates.ts` (baris 14, 132)
- **Kutipan Kode Nyata:**
```ts
// src/stores/useWorkspaceStore.ts:83-114
export const useWorkspaceStore = create<WorkspaceState>()(
  immer((set) => ({
    workspaces: [],
    activeWorkspaceId: null,
    // ...
    themeMode: "light",
    accentTheme: "indigo",
    editorFontFamily: "sans",
    editorFontSize: 15,
    editorFullWidth: false,
    editorScale: 120,
    preferredDbViews: {},
```
```ts
// src/lib/export-import.ts:325-338
  const parsed = JSON.parse(rawText) as { pages?: Partial<Page>[] } | Partial<Page>[];
  const rawPages = Array.isArray(parsed) ? parsed : parsed.pages ?? [];
  // ...
  return rawPages
    .filter((p) => p && typeof p.title === "string" && p.title.trim().length > 0)
    .slice(0, MAX_JSON_IMPORT_PAGES)
    .map((p) => ({
      title: p.title!.trim().slice(0, 200),
      contentJson: typeof p.contentJson === "string" ? p.contentJson : "{}",
      plainText: typeof p.plainText === "string" ? p.plainText : "",
      icon: typeof p.icon === "string" ? p.icon.slice(0, 40) : "file-text",
    }));
```
- **Penjelasan & Akar Masalah:**
  1. `useWorkspaceStore` tidak memakai persistensi apa pun dan tidak menyinkronkan `theme` / `accent` ke tabel `workspaces` SQLite yang padahal sudah memiliki kolomnya (`migrations.rs:21-22`). Setiap app ditutup dan dibuka ulang, semua pengaturan UI, tab terbuka, dan `preferredDbViews` kembali ke default.
  2. `workspaceToJsonBackup` mengklaim mengekspor `"Seluruh workspace + metadata"`, tetapi `parseJsonBackupImport` hanya memetakan 4 field halaman datar (`title`, `contentJson`, `plainText`, `icon`). Seluruh `databases`, `database_rows`, `snapshots`, `tags`, `links`, `parentId`, dan `isFavorite` dibuang diam-diam saat impor!
  3. Data pengguna nyata (Infinite Canvas, Synced Blocks, Custom Templates, posisi node Graph) disimpan di `localStorage` tanpa scoping workspace pada Canvas/Templates/Synced Blocks dan tidak ikut dalam ekspor SQLite/JSON Backup.
- **Dampak & Skenario Kegagalan:** Pengguna mengaktifkan Mode Gelap & font Serif -> restart aplikasi -> kembali ke Terang & Sans. Pengguna melakukan ekspor JSON Backup, pindah komputer/install ulang, lalu impor JSON -> seluruh database, papan kanban, kalender, tag, sub-halaman hierarkis, kanvas, dan riwayat versi hilang.
- **Rekomendasi Perbaikan:**
  1. Persistensi preferensi UI ke `localStorage` (dengan Zustand `persist` atau IPC settings table) DAN sinkronkan `theme` + `accent` ke tabel `workspaces` SQLite via `updateWorkspace`.
  2. Buat tabel SQLite baru (migrasi v2) untuk `canvases` (per `workspace_id`), `synced_blocks` (per `workspace_id`), dan `templates`, atau setidaknya scope key per workspace dan sertakan semuanya dalam JSON Backup.
  3. Perbarui `parseJsonBackupImport` + `ExportImportModal` untuk memulihkan `parentId` (via mapping oldId → newId), `isFavorite`, `databases` + `database_rows`, `tags`, `links`, dan `snapshots` secara utuh.
- **Risiko Regresi & Mitigasi:** Skema JSON v1 lama tetap harus didukung untuk backward compatibility (`schemaVersion === 1`).
- **Definition of Done & Cara Verifikasi:** Ubah tema ke Gelap + Rose + Serif + Scale 110% → reload/restart app → pengaturan tetap bertahan. Ekspor JSON workspace berisi sub-halaman, database dengan baris, tag, & canvas → impor ke workspace baru → seluruh struktur dan data pulih 100%.
- **Dependensi:** `F-03`, `F-10`.

---

### `[F-05]` CSP Dinonaktifkan (`csp: null`), Sanitasi Regex Mermaid Rentan XSS, dan Panggilan Jaringan Eksternal Google Fonts

- **Dimensi:** G (Keamanan), K (Distribusi), L (Privasi) | **Severity:** 🟠 Critical | **Effort:** M | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src-tauri/tauri.conf.json` (baris 27–29)
  - `src/features/editor/nodes/MermaidView.tsx` (baris 15–20, 136)
  - `src/features/workspace/PageView.tsx` (baris 553–556)
  - `index.html` (baris 9–14)
- **Kutipan Kode Nyata:**
```json
// src-tauri/tauri.conf.json:27-29
    "security": {
      "csp": null
    }
```
```ts
// src/features/editor/nodes/MermaidView.tsx:15-20
function sanitizeMermaidSvg(rawSvg: string): string {
  return rawSvg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript\s*:/gi, "");
}
```
```html
<!-- index.html:9-14 -->
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
      rel="stylesheet"
    />
```
- **Penjelasan & Akar Masalah:**
  1. `csp: null` menonaktifkan Content Security Policy pada Tauri WebView2. Dalam aplikasi Tauri v2 yang memiliki `fs:default` dan `dialog:default`, setiap kerentanan XSS memiliki dampak eskalasi langsung ke akses IPC lokal.
  2. `sanitizeMermaidSvg` menggunakan pendekatan *regex blacklist*, yang secara historis terkenal mudah dilewati (misalnya `<foreignObject>`, `<a xlink:href="javascript&#x3a;...">`, `<animate>`, `<set>`, `<use href="data:image/svg+xml,...">`, atau tag bersarang seperti `<scr<script>ipt>`).
  3. `index.html` menghubungi `fonts.googleapis.com` secara runtime di aplikasi "offline-first", melanggar jaminan privasi luring dan memperpanjang timeout jaringan bila offline dengan DNS terblokir.
  4. `PageView.tsx:555` merender `backgroundImage: url(${page.coverUrl})` tanpa memvalidasi skema URI yang aman (jika `coverUrl` dari impor JSON mengandung karakter kutip/kurung tutup atau skema tak diharapkan).
- **Dampak & Skenario Kegagalan:** Pengguna mengimpor file `.json` backup dari pihak ketiga yang berisi diagram Mermaid atau `coverUrl` berbahaya -> eksekusi skrip / injeksi UI di WebView tanpa ada proteksi CSP. Selain itu, saat offline total, font `Inter`/`JetBrains Mono` gagal termuat.
- **Rekomendasi Perbaikan:**
  1. Bundel font `Inter` & `JetBrains Mono` secara lokal (mis. `@fontsource/inter`, `@fontsource/jetbrains-mono` atau WOFF2 di `public/fonts/`) dan hapus link Google Fonts dari `index.html`.
  2. Terapkan **CSP ketat** di `src-tauri/tauri.conf.json` (mis. `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ipc: http://ipc.localhost; object-src 'none'; base-uri 'self';`). *(Catatan: evaluasi inline style KaTeX/Shiki/Mermaid/Tailwind sebelum mengunci `style-src` dan hindari `unsafe-eval`).*
  3. Ganti `sanitizeMermaidSvg` regex dengan **DOMPurify** (`dompurify` dengan `USE_PROFILES: { svg: true, svgFilters: true }`, melarang `foreignObject` & `use`).
  4. Validasi `coverUrl` dan `BookmarkView` URL dengan allowlist skema aman (`linear-gradient(...)` terstruktur atau `data:image/(png|jpeg|webp|gif);base64,...`).
- **Risiko Regresi & Mitigasi:** CSP terlalu ketat bisa memblokir stylesheet inline KaTeX/Shiki atau worker; wajib uji di binary build Tauri asli (`tauri build` / `tauri dev`) dengan DevTools WebView2 mengecek zero CSP violation.
- **Definition of Done & Cara Verifikasi:** Tidak ada request jaringan eksternal di tab Network saat boot offline; CSP aktif di `tauri.conf.json`; payload XSS uji di node Mermaid & JSON import (`<svg onload=...>`, `<foreignObject><img src=x onerror=alert(1)>`, `xlink:href="javascript:..."`) terblokir 100%.
- **Dependensi:** `F-08`.

---

### `[F-06]` Race Condition pada Pembaruan Sel Database (`TimelineView`) & Flood Query Tanpa Debounce

- **Dimensi:** E (Performa), H (Keandalan) | **Severity:** 🟠 Critical | **Effort:** S | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src/features/database/views/TimelineView.tsx` (baris 68–79)
  - `src/features/database/DatabaseView.tsx` (baris 199–211)
  - `src/features/database/views/TableView.tsx` (baris 181–215)
  - `src/features/database/DatabaseRowModal.tsx` (baris 69, 163, 198)
  - `src/features/workspace/WorkspaceShell.tsx` (baris 187–212)
- **Kutipan Kode Nyata:**
```tsx
// src/features/database/views/TimelineView.tsx:68-79
  const shiftRowDates = (row: ParsedRow, deltaDays: number) => {
    // ...
    if (!Number.isNaN(s.getTime())) {
      onUpdateCell(row.id, "startDate", format(addDays(s, deltaDays), "yyyy-MM-dd"));
    }
    if (!Number.isNaN(e.getTime())) {
      onUpdateCell(row.id, "dueDate", format(addDays(e, deltaDays), "yyyy-MM-dd"));
    }
  };
```
```tsx
// src/features/database/DatabaseView.tsx:199-211
  const handleUpdateCell = async (rowId: string, propId: string, value: unknown) => {
    if (!database) return;
    const row = parsedRows.find((r) => r.id === rowId);
    if (!row) return;
    const nextValues = { ...row.values, [propId]: value };
    await tauriApi.upsertDatabaseRow({ ... });
    void queryClient.invalidateQueries({ queryKey: ["database-rows", database.id] });
  };
```
- **Penjelasan & Akar Masalah:**
  1. `shiftRowDates` memanggil `onUpdateCell` dua kali sinkron; kedua panggilan membaca snapshot `row.values` yang sama sebelum `queryClient.invalidateQueries` selesai, sehingga pembaruan kedua (`dueDate`) menimpa perubahan pertama (`startDate`) di SQLite!
  2. `TableView` dan `DatabaseRowModal` mengikat `onChange` langsung ke `onUpdateCell`, menembak IPC `upsertDatabaseRow` + query invalidation pada setiap karakter ketikan.
  3. Split-pane mengizinkan membuka halaman yang sama di pane kiri dan kanan dengan dua editor TipTap terpisah yang saling menimpa `content_json` tanpa sinkronisasi.
- **Dampak & Skenario Kegagalan:** Menggeser jadwal di Timeline View membuat rentang tanggal rusak (hanya tanggal akhir yang bergeser, durasi memendek/memanjang salah). Mengetik cepat di sel tabel terasa tersendat pada dataset ratusan baris dan berisiko karakter hilang jika respons async datang tidak berurutan.
- **Rekomendasi Perbaikan:**
  1. Ganti `onUpdateCell(rowId, propId, val)` menjadi mendukung patch multi-properti `onUpdateRowValues(rowId, patch: Record<string, unknown>)` dengan optimistic cache update di React Query.
  2. Gunakan state lokal + debounce 250ms / commit `onBlur` pada input teks/angka di `TableView` dan `DatabaseRowModal`.
  3. Di Split-Pane, cegah memilih `pageId` yang sama atau sinkronkan event pembaruan antar pane.
- **Risiko Regresi & Mitigasi:** Commit `onBlur` berisiko tidak tersimpan jika user langsung menutup modal; flush pending edit saat modal ditutup atau komponen unmount.
- **Definition of Done & Cara Verifikasi:** Klik geser jadwal di `TimelineView` -> baik `startDate` maupun `dueDate` sama-sama bergeser tepat 1 hari. Ketik 20 karakter cepat di sel `TableView` -> hanya 1–2 IPC write terpicu setelah jeda/blur.
- **Dependensi:** `F-01`, `F-15`.

---

### `[F-07]` Siklus Hierarki Halaman, Orphan Sub-Halaman saat Trash, & Aksi Destruktif Tanpa Konfirmasi

- **Dimensi:** A (Workflow), B (UX), H (Keandalan) | **Severity:** 🟠 Critical | **Effort:** M | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src-tauri/src/db/repository.rs` (`move_page`: 321–341; `trash_page`: 343–355)
  - `src/features/workspace/Sidebar.tsx` (`buildTree`: 70–89; `handleSwitchWorkspace`: 424–431)
  - `src/features/workspace/TrashView.tsx` (baris 54–65, 80, 152–159)
- **Kutipan Kode Nyata:**
```rust
// src-tauri/src/db/repository.rs:321-331
pub fn move_page(conn: &Connection, page_id: &str, parent_id: Option<String>, sort_order: i64) -> NotmeResult<Page> {
    if parent_id.as_deref() == Some(page_id) {
        return Err(NotmeError::InvalidInput("A page cannot be its own parent".to_string()));
    }
```
```tsx
// src/features/workspace/TrashView.tsx:54-65
  const handleBulkDelete = async () => {
    for (const id of selectedList) {
      await tauriApi.deletePagePermanently(id);
    }
    ...
```
- **Penjelasan & Akar Masalah:**
  1. `move_page` tidak memeriksa siklus leluhur tak langsung (`A` jadi anak `B`, `B` jadi anak `A`). Di `Sidebar.tsx:70-89`, `buildTree` hanya memasukkan node ke `roots` jika `!map.has(node.parentId)`; dua node yang saling menunjuk membuat seluruh subtree menghilang dari sidebar!
  2. `trash_page` tidak memindahkan sub-halaman anak ke sampah, sehingga anak-anak halaman yang dibuang mendadak muncul di root sidebar (`!map.has(parentId)`).
  3. `TrashView.tsx:80` menulis *"Halaman dihapus permanen otomatis setelah 30 hari"*, padahal tidak ada satu baris pun kode auto-purge di Rust maupun TS. Dan tombol `Hapus permanen` langsung menghapus data tanpa dialog konfirmasi.
  4. `Sidebar.tsx:424-431` (`handleSwitchWorkspace`) tidak me-reset `tabs` saat berganti workspace, membiarkan tab menampilkan halaman milik workspace sebelumnya.
- **Dampak & Skenario Kegagalan:** Salah klik `Hapus permanen` di Trash langsung menghancurkan banyak catatan tanpa bisa dibatalkan. Beralih workspace membuat user mengedit halaman workspace lama sambil berada di workspace baru.
- **Rekomendasi Perbaikan:**
  1. Di `move_page`, lakukan traversal leluhur (atau recursive CTE SQLite) untuk menolak siklus `parent_id`.
  2. Di `trash_page` & `restore_page`, lakukan propagasi atau tampilkan penanda jelas, serta periksa `activeTab` di `PageView`/`Sidebar` untuk menutup/mengalihkan tab yang halamannya dibuang ke Trash atau saat berganti workspace.
  3. Tambahkan modal konfirmasi pada `handleBulkDelete` di `TrashView.tsx`, dan implementasikan pembersihan >30 hari saat startup `run_migrations`/init di Rust (atau hapus klaim 30 hari bila belum diinginkan).
- **Risiko Regresi & Mitigasi:** Auto-purge 30 hari berisiko menghapus catatan jika jam sistem user melompat; jalankan hanya bila `trashed_at` valid RFC3339 dan >30 hari, atau jadikan tombol manual "Kosongkan Sampah".
- **Definition of Done & Cara Verifikasi:** Unit test Rust gagal jika mencoba siklus `A -> B -> A`; trash parent ikut menangani child dan mengalihkan tab aktif; hapus permanen memunculkan dialog konfirmasi; switch workspace mengganti daftar tab & tema.
- **Dependensi:** `F-04`.

---

### `[F-08]` Blind Spot Pengujian: Seluruh E2E Playwright Hanya Menguji Mock JS, `pytest tests/` Collect 0 Item

- **Dimensi:** J (Testing & Observabilitas), F (Kompatibilitas) | **Severity:** 🟠 Critical | **Effort:** M | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src/lib/tauri-api.ts` (baris 212–225, 227–726)
  - `tests/verify_stage1.py` s/d `tests/verify_stage10_notion_parity.py`
  - `tests/verify_stage10_notion_parity.py` (baris 12–14)
- **Kutipan Kode Nyata:**
```ts
// src/lib/tauri-api.ts:216-225
async function callCommand<T>(
  cmd: string,
  args?: Record<string, unknown>,
  webFallback?: () => T | Promise<T>
): Promise<T> {
  if (!isTauriRuntime() && webFallback) {
    return webFallback();
  }
  return invoke<T>(cmd, args);
}
```
```python
# tests/verify_stage10_notion_parity.py:12-14
ARTIFACT_SHOTS = Path(
    r"C:\Users\Administrator\.gemini\antigravity\brain\282a01a2-a6c3-49bb-bb75-38963132125f\screenshots"
)
```
- **Penjelasan & Akar Masalah:** Ketika Playwright menjalankan `bun run dev`, `window.__TAURI_INTERNALS__` bernilai `undefined`, sehingga 100% tes E2E mengeksekusi cabang `webFallback` (array JavaScript di RAM) dan sama sekali tidak menyentuh `invoke()`, serialization serde Rust, `DbPool`, atau SQLite! Akibatnya bug fatal di Rust seperti `applyCover(null)` (`F-11`) lolos tes Playwright. Selain itu, seluruh file tes bernama `verify_stage*.py` (bukan `test_*.py`), sehingga `python -m pytest tests/` mengoleksi `0 items`, dan `verify_stage10_notion_parity.py` menulis screenshot ke path absolut mesin tertentu.
- **Dampak & Skenario Kegagalan:** Pengembang melihat "11/11 passed" di browser lalu merilis installer Windows dengan keyakinan tinggi, padahal kode Rust IPC & SQLite di produksi mengalami bug yang tidak pernah terdeteksi oleh Playwright.
- **Rekomendasi Perbaikan:**
  1. Tambahkan `pytest.ini` / `pyproject.toml` (`python_files = test_*.py verify_*.py`) atau rename file ke `test_*.py`, serta hapus path absolut di `verify_stage10_notion_parity.py` menjadi path relatif (`ROOT / "tests" / "screenshots"`).
  2. Tambahkan unit test Rust di `src-tauri/src/` yang menguji langsung serialisasi JSON `commands::*` / `models::*` (termasuk `null` untuk clear field, input korup, dan siklus `move_page`).
  3. Tambahkan E2E desktop nyata menggunakan Tauri WebDriver (`tauri-driver` + Edge WebDriver pada Windows) atau test runner Rust/side-by-side IPC contract test yang memverifikasi frontend memanggil command yang identik dengan skema backend.
  4. Tambahkan unit test Vitest untuk `databaseEngine.ts`, `export-import.ts`, dan `useWorkspaceStore.ts`.
- **Risiko Regresi & Mitigasi:** `tauri-driver` membutuhkan `msedgedriver.exe` sesuai versi Edge/WebView2 di Windows; sediakan fallback skrip jelas di README/CI.
- **Definition of Done & Cara Verifikasi:** `python -m pytest tests/` otomatis mendeteksi dan menjalankan seluruh test; tersedia minimal 1 smoke test Tauri WebDriver nyata + contract test IPC + unit test frontend.
- **Dependensi:** `F-11`.

---

### `[F-09]` Ledakan Bundle `dist/` (429 File / 16.3 MB akibat Shiki) & Penyimpanan Base64 Media di JSON SQLite

- **Dimensi:** E (Performa), G (Keamanan/Availability), K (Distribusi) | **Severity:** 🟠 Critical | **Effort:** M | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src/features/editor/nodes/CodeBlockView.tsx` (baris 6–17, 31–35)
  - `src/features/editor/nodes/EmbedView.tsx` (baris 21, 83–106)
  - `src/features/workspace/PageView.tsx` (baris 255–263)
  - Output direktori `dist/`: 429 file, 16,326,133 bytes (`cpp` 626 KB, `wasm` 622 KB, ratusan tema/grammar)
- **Kutipan Kode Nyata:**
```tsx
// src/features/editor/nodes/CodeBlockView.tsx:31-35
const { codeToHtml } = await import("shiki");
const html = await codeToHtml(codeText || " ", {
  lang: language,
  theme: "github-dark",
});
```
```tsx
// src/features/workspace/PageView.tsx:255-263
  const handleCoverFile = (files: FileList) => {
    const file = files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") void applyCover(reader.result);
    };
    reader.readAsDataURL(file);
  };
```
- **Penjelasan & Akar Masalah:**
  1. `import("shiki")` memicu bundler Vite memancarkan *semua* ~200+ grammar bahasa dan puluhan tema Shiki sebagai chunk terpisah (total 429 file di `dist/`), meskipun `CodeBlockView` hanya mendukung 10 bahasa (`rust`, `typescript`, `javascript`, `python`, `sql`, `json`, `html`, `css`, `bash`, `yaml`) dan 1 tema (`github-dark`).
  2. `EmbedView` mengonversi file hingga 8 MB menjadi string base64 (~10.7 MB) dan menyimpannya langsung di `pages.content_json`, yang kemudian disalin lagi ke `blocks.content_json` setiap 350 ms saat user mengetik, dan diduplikasi lagi setiap membuat Snapshot! `PageView.handleCoverFile` bahkan tidak memiliki batas ukuran file sama sekali.
- **Dampak & Skenario Kegagalan:** Installer membengkak dan waktu build melambat oleh ratusan chunk Shiki yang mati. Pada sisi runtime, menaruh 5 gambar 5 MB + membuat beberapa snapshot menggembungkan `notme.db` hingga ratusan MB, membuat `JSON.parse`/`JSON.stringify` setiap 350 ms membekukan UI WebView, dan melampaui batas impor JSON 10 MB saat melakukan backup/restore.
- **Rekomendasi Perbaikan:**
  1. Gunakan `shiki/core` (`createHighlighterCore`) + `shiki/engine/javascript` dan hanya import 10 grammar + 1 tema (`github-dark`) yang didukung UI.
  2. Simpan file media lokal & cover ke direktori `app_data_dir/assets/<uuid>.<ext>` via command Rust `save_local_asset` dan referensikan via custom protocol/asset URL Tauri (`convertFileSrc`), alih-alih menaruh base64 di `content_json` / `cover_url`.
  3. Tambahkan validasi ukuran maksimal dan tipe MIME pada `handleCoverFile`.
- **Risiko Regresi & Mitigasi:** Catatan lama yang sudah memiliki `data:` URI tetap harus bisa ditampilkan (backward compatible), dan ekspor JSON perlu opsi membungkus aset atau mengekspor ZIP/folder aset.
- **Definition of Done & Cara Verifikasi:** Jumlah file di `dist/` turun drastis (<40 file) dan ukuran berkurang signifikan; mengunggah gambar 5 MB tidak menambah ukuran `pages.content_json` lebih dari beberapa ratus byte dan mengetik tetap <16 ms/frame.
- **Dependensi:** `F-01`, `F-04`, `F-10`.

---

### `[F-10]` Fitur "Setengah Jadi / Placeholder" di Database (`Relation`/`Rollup`), Export/Import, dan Inspector

- **Dimensi:** A (Workflow & Kematangan), F (Kompatibilitas) | **Severity:** 🟡 High | **Effort:** M | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src/features/database/PropertyEditorModal.tsx` (baris 45–46)
  - `src/features/database/views/TableView.tsx` (baris 126–216)
  - `src/features/database/DatabaseRowModal.tsx` (baris 94–170)
  - `src/features/export/ExportImportModal.tsx` (baris 79, 120–123, 316–320)
  - `src/lib/export-import.ts` (baris 46–109, 148–188)
  - `src/features/editor/PageInspectorRail.tsx` (baris 43–48)
- **Kutipan Kode Nyata:**
```ts
// src/lib/export-import.ts:86-95
      case "mathBlock": {
        const latex = String(node.attrs?.latex ?? "");
        lines.push(`$$\n${latex}\n$$`);
        break;
      }
      case "mermaidBlock": {
        const code = String(node.attrs?.code ?? "");
        lines.push(`\`\`\`mermaid\n${code}\n\`\`\``);
        break;
      }
```
```tsx
// src/features/editor/PageInspectorRail.tsx:43-48
  const unlinkedMentions = allPages.filter(
    (p) =>
      p.title !== pageTitle &&
      !backlinkPageIds.has(p.id) &&
      p.title.toLowerCase().includes(pageTitle.split(" ")[0]?.toLowerCase() ?? "")
  );
```
- **Penjelasan & Akar Masalah:**
  1. **Database:** `Relation` dan `Rollup` ada di menu tipe properti (`PropertyEditorModal.tsx:45-46`), tetapi tidak memiliki konfigurasi target database/agregasi dan di `TableView`/`DatabaseRowModal` jatuh ke input teks biasa. `multi_select` di `TableView` juga jatuh ke input teks sehingga merusak array menjadi string.
  2. **Export Markdown & HTML:** `tiptapDocToMarkdown` membaca `attrs.latex` (padahal `MathNode` memakai `attrs.formula`) dan `attrs.code` (padahal `MermaidNode` memakai `attrs.chart`), sehingga ekspor rumus & diagram menghasilkan blok kosong `$$\n\n$$`! Blok `toggle`, `columnsBlock`, `table`, `bookmarkBlock`, `embedBlock`, `tocBlock`, `actionButton` juga tidak ditangani di switch case. Sementara `pageToHtml` membelah markdown per paragraf kosong dan merusak list/bold/code inline menjadi `<p>` mentah.
  3. **Checkbox No-Op:** `ExportImportModal` punya checkbox `"Sertakan lampiran & blok kode"` (`includeAttachments`) yang tidak berpengaruh ke hasil ekspor apa pun, dan `includeHistory` pada ekspor JSON hanya mengambil snapshot dari `activePage`, bukan semua halaman workspace.
  4. **Unlinked Mentions:** Hanya mencocokkan kata pertama judul halaman dengan judul halaman lain, bukan isi catatan (`plain_text`)!
- **Dampak & Skenario Kegagalan:** Pengguna mengekspor catatan penting berisi rumus KaTeX, diagram Mermaid, tabel, atau kolom ke Markdown/HTML/PDF -> sebagian besar konten hilang atau rusak. Pengguna memilih tipe properti `Relation` atau `Rollup` -> hanya muncul kotak teks biasa yang tidak melakukan relasi apa pun.
- **Rekomendasi Perbaikan:**
  1. Sembunyikan/tunda tipe `Relation` & `Rollup` hingga benar-benar diimplementasikan, atau implementasikan relasi antar-database SQLite secara utuh; perbaiki renderer sel `multi_select` & `url` di `TableView`.
  2. Perbaiki `tiptapDocToMarkdown` agar membaca `attrs.formula` & `attrs.chart`, serta mendukung seluruh 12 custom node dan `table`. Gunakan konverter HTML yang proper (mis. `generateHTML` dari `@tiptap/html` atau renderer AST TipTap langsung) untuk `pageToHtml`.
  3. Hubungkan `includeAttachments` secara nyata (strip media/codeBlock bila false) dan muat snapshot semua halaman saat ekspor JSON `includeHistory`.
  4. Implementasikan pencarian unlinked mentions terhadap `plain_text` di SQLite atau hapus bagian tersebut hingga akurat.
- **Risiko Regresi & Mitigasi:** `@tiptap/html` perlu daftar extensions yang sama dengan `NotmeEditor` (tanpa React NodeView jika berjalan headless); gunakan renderer AST rekursif murni pada JSONContent agar aman, cepat, dan bebas XSS (escaping HTML).
- **Definition of Done & Cara Verifikasi:** Ekspor halaman berisi semua tipe blok ke `.md` dan `.html` → seluruh rumus, mermaid, tabel, toggle, kolom, dan bookmark terekspor utuh; unit test memverifikasi round-trip Markdown & HTML.
- **Dependensi:** `F-04`.

---

### `[F-11]` Tidak Bisa Menghapus Cover/Ikon di Backend Rust (`Option::or`) & Validasi Input Backend Minim

- **Dimensi:** A (Workflow), G (Keamanan), H (Keandalan) | **Severity:** 🟡 High | **Effort:** S | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src-tauri/src/db/repository.rs` (`update_workspace`: 189; `update_page`: 293–294)
  - `src-tauri/src/models/mod.rs` (`UpdatePageInput`: 88–98)
  - `src/features/workspace/PageView.tsx` (baris 182–185, 502, 583)
- **Kutipan Kode Nyata:**
```rust
// src-tauri/src/db/repository.rs:290-296
pub fn update_page(conn: &Connection, input: UpdatePageInput) -> NotmeResult<Page> {
    let existing = get_page(conn, &input.id)?;
    let title = input.title.unwrap_or(existing.title);
    let icon = input.icon.or(existing.icon);
    let cover_url = input.cover_url.or(existing.cover_url);
```
```tsx
// src/features/workspace/PageView.tsx:583
<NotmeDropdownItem danger onSelect={() => void applyCover(null)}>
  Hapus cover
</NotmeDropdownItem>
```
- **Penjelasan & Akar Masalah:** Pada Rust, `UpdatePageInput` mendefinisikan `pub cover_url: Option<String>`. Ketika frontend mengirim `{ id, coverUrl: null }` saat klik `"Hapus cover"`, `serde_json` mendeserialisasi baik field yang hilang maupun `null` sebagai `None`. Kemudian `input.cover_url.or(existing.cover_url)` mempertahankan `existing.cover_url` yang lama! Hal ini tidak pernah tertangkap karena mock JS di `tauri-api.ts:441` memakai `Object.assign(found, input)` yang menimpa field menjadi `null`. Selain itu, `repository.rs` tidak memvalidasi keabsahan JSON pada `content_json`, `schema_json`, `properties_json` atau panjang/allowlist tema.
- **Dampak & Skenario Kegagalan:** Di aplikasi desktop Tauri asli, sekali pengguna menambahkan sampul halaman (cover), tombol `"Hapus cover"` / `"Hapus Cover"` sama sekali gagal menghapusnya (cover muncul lagi setelah refresh/buka ulang).
- **Rekomendasi Perbaikan:**
  1. Gunakan `Option<Option<String>>` dengan custom deserializer (double-option pattern / `serde_with::rust::double_option` atau enum `PatchField<T>` `Unchanged | Clear | Set(T)`) untuk `icon` dan `cover_url` di `UpdatePageInput` & `UpdateWorkspaceInput`.
  2. Validasi JSON input (`serde_json::from_str::<serde_json::Value>`) dan batas ukuran wajar di command Rust.
- **Risiko Regresi & Mitigasi:** Pastikan `serde` deserialization tetap menerima payload parsial (field di-omit = `Unchanged`, field eksplisit `null` = `Clear`).
- **Definition of Done & Cara Verifikasi:** Unit test Rust membuktikan `UpdatePageInput { cover_url: Clear, .. }` mengosongkan `cover_url` menjadi `NULL` di SQLite, sementara omit field mempertahankan nilai lama.
- **Dependensi:** `F-08`.

---

### `[F-12]` Bug Zona Waktu UTC (`toISOString().slice(0, 10)`) & Inkonsistensi Ikon Jurnal Harian

- **Dimensi:** A (Workflow), F (Kompatibilitas) | **Severity:** 🟡 High | **Effort:** S | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src/features/workspace/Sidebar.tsx` (baris 445, 455)
  - `src/features/command-palette/CommandPalette.tsx` (baris 273, 283)
  - `src/features/workspace/CollectionsView.tsx` (baris 16, 20)
  - `src/features/editor/SlashCommandMenu.tsx` (baris 90–94)
  - `src/features/editor/nodes/ActionButtonView.tsx` (baris 84)
  - `src/features/database/DatabaseView.tsx` (baris 225–226)
- **Kutipan Kode Nyata:**
```ts
// src/features/workspace/Sidebar.tsx:445,455
const today = new Date().toISOString().slice(0, 10);
...
icon: "calendar",

// src/features/command-palette/CommandPalette.tsx:273,283
const today = new Date().toISOString().slice(0, 10);
...
icon: "📅",
```
- **Penjelasan & Akar Masalah:** `Date.prototype.toISOString()` selalu mengembalikan waktu dalam UTC (`Z`), bukan zona waktu lokal OS pengguna. Selain itu, `Sidebar` memberi ikon `"calendar"` sedangkan `CommandPalette` memberi ikon `"📅"` (yang sebelumnya dilarang oleh test `verify_stage10_notion_parity.py:110`!).
- **Dampak & Skenario Kegagalan:** Pengguna di Indonesia (WIB UTC+7) yang membuka `"Jurnal Hari Ini"` atau menyisipkan `/today` antara pukul 00:00 hingga 06:59 pagi akan dibuatkan catatan bertanggal **kemarin**. Bila membuka dari Command Palette, muncul emoji berwarna `📅` di sidebar, melanggar konsistensi ikon monokrom yang diuji di Stage 10.
- **Rekomendasi Perbaikan:**
  1. Buat helper tunggal `getLocalDateString(date = new Date()): string` memakai `format(date, "yyyy-MM-dd")` dari `date-fns` (yang sudah terpasang) di `src/lib/date.ts` dan pakai di seluruh 6 lokasi.
  2. Ekstrak aksi `openTodayJournal` ke satu fungsi bersama dengan ikon konsisten `"calendar"`.
- **Risiko Regresi & Mitigasi:** Untuk `updatedAt` di SQLite (`Utc::now().to_rfc3339()`), konversi `new Date(p.updatedAt)` ke tanggal lokal sebelum membandingkan di `CollectionsView` `"Diubah Hari Ini"`.
- **Definition of Done & Cara Verifikasi:** Unit test dengan mock timezone/jam `00:30` UTC+7 menghasilkan tanggal hari lokal, bukan hari sebelumnya; Command Palette & Sidebar membuat Jurnal dengan ikon identik.
- **Dependensi:** `F-18`.

---

### `[F-13]` Cacat Fungsional Editor: CodeBlock Scroll Desync, Find-in-Page Tanpa Highlight & Mati di Split-Pane, Columns Teks Datar

- **Dimensi:** A (Workflow), B (UX), C (UI) | **Severity:** 🟡 High | **Effort:** M | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src/features/editor/nodes/CodeBlockView.tsx` (baris 89–104)
  - `src/features/editor/FindInPageBar.tsx` (baris 36–41)
  - `src/features/workspace/PageView.tsx` (baris 118–128, 356–362)
  - `src/features/editor/nodes/ColumnsView.tsx` (baris 86–106)
  - `src/features/editor/PeekPageModal.tsx` (baris 69–73)
  - `src/features/editor/NotmeEditor.tsx` (baris 419–435)
- **Kutipan Kode Nyata:**
```tsx
// src/features/editor/nodes/CodeBlockView.tsx:90-103
        {highlighted && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden px-4 py-3 ..."
            dangerouslySetInnerHTML={{ __html: highlighted }}
          />
        )}
        <pre
          className={`relative z-10 m-0 overflow-x-auto bg-transparent ... ${
            highlighted ? "text-transparent caret-white" : "text-[var(--notme-text-code)]"
          }`}
        >
```
- **Penjelasan & Akar Masalah:**
  1. Pada `CodeBlockView`, `<pre>` dapat menggulir secara horizontal (`overflow-x-auto`), sementara layer Shiki di belakangnya (`overflow-hidden`) diam di tempat — saat kode lebih lebar dari kontainer, teks warna Shiki dan kursor transparan langsung tidak selaras (desync).
  2. `FindInPageBar` tidak menambahkan dekorasi ProseMirror atau highlight DOM pada hasil temuan (hanya `setTextSelection` di editor yang sedang tidak fokus, yang hampir tidak terlihat di beberapa tema), dan `PageView` menonaktifkan shortcut `Ctrl+F` serta `FindInPageBar` saat `compact === true` (mode split-pane).
  3. `ColumnsView` memakai `<NotmeTextarea>` sehingga kolom tidak mendukung heading, checkbox, daftar, atau blok lain. `PeekPageModal` juga hanya menampilkan `<p>{peekPage?.plainText}</p>`.
  4. `moveActiveBlock` & `duplicate-block` memanggil `editor.commands.setContent(...)` seluruh dokumen alih-alih transaksi ProseMirror `tr.replaceWith` / `tr.insert`.
- **Dampak & Skenario Kegagalan:** Menulis baris kode >70 karakter di CodeBlock membuat teks tampak berbayang/berantakan. `Ctrl+F` mati saat split-pane dan pengguna sulit melihat lokasi hasil pencarian di dokumen panjang.
- **Rekomendasi Perbaikan:**
  1. Sinkronkan `scrollLeft` `<pre>` ke wrapper Shiki (atau bungkus keduanya dalam satu scroll container `overflow-x-auto` bersama `w-max min-w-full`).
  2. Gunakan ProseMirror Decoration plugin untuk menyorot seluruh kecocokan `FindInPageBar` dan aktifkan di split-pane pada pane yang terakhir aktif.
  3. Ubah `moveActiveBlock` & `duplicate-block` memakai transaksi ProseMirror (`editor.view.dispatch`) agar undo/redo dan NodeView lain tidak ter-reset.
- **Risiko Regresi & Mitigasi:** Pastikan teks transparan di CodeBlock tetap sinkron font/tab-size dengan output Shiki (`tab-size: 2`, `white-space: pre`).
- **Definition of Done & Cara Verifikasi:** Baris kode panjang 150 karakter di CodeBlock digulir horizontal → highlight dan posisi kursor tetap presisi 100%; `Ctrl+F` menampilkan highlight kuning/aksen di editor termasuk di mode split-pane.
- **Dependensi:** `F-09`.

---

### `[F-14]` Ketidakjujuran Label UI, Jargon Teknis Bocor, & Masalah Responsivitas Jendela 900px

- **Dimensi:** B (UX), C (UI) | **Severity:** 🟡 High | **Effort:** S | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src/features/workspace/WorkspaceShell.tsx` (baris 106–128, 513)
  - `src/App.tsx` (baris 188–195)
  - `src/features/editor/PageInspectorRail.tsx` (baris 51)
  - `src/features/database/views/TableView.tsx` (baris 180–198)
  - `docs/screenshots/03-database-table.png`
- **Kutipan Kode Nyata:**
```tsx
// src/features/workspace/WorkspaceShell.tsx:121-124 & 513
} else if (e.key === "0") {
  e.preventDefault();
  setEditorScale(120);
}
...
["Reset Scale (100%)", "Ctrl + 0"],
```
```tsx
// src/features/editor/PageInspectorRail.tsx:51
<aside className="hidden w-[250px] shrink-0 flex-col gap-6 border-l border-[var(--notme-border)] bg-[var(--notme-bg-app)] px-5 py-10 lg:flex">
```
- **Penjelasan & Akar Masalah:**
  1. Shortcut `Ctrl+0` berlabel `"Reset Scale (100%)"`, padahal mengeset `120%` (default awal juga `120%`), dan pengubahan `document.documentElement.style.fontSize` menskalakan seluruh shell UI (sidebar, modal, titlebar), bukan sekadar *"SKALA TAMPILAN EDITOR (SCALE)"*.
  2. Titlebar terus-menerus memajang badge `"SQLite WAL · FTS5"` yang merupakan informasi debug developer, memakan tempat di titlebar pada layar sempit.
  3. `PageInspectorRail` memiliki kelas `hidden ... lg:flex`. Karena `tauri.conf.json` mengizinkan `minWidth: 900`, pada lebar jendela 900–1023px menekan tombol Info (`page-inspector-btn`) mengubah state menjadi `open` tetapi panel sama sekali tidak tampil!
  4. Di `TableView.tsx:180-198`, tombol `"Buka"` yang `opacity-0` tetap mengambil space horizontal di flex row sel NAMA, memotong judul item (`"Block editor engi..."` di `docs/screenshots/03-database-table.png`).
- **Dampak & Skenario Kegagalan:** Pengguna di laptop 13" atau jendela 920px mengklik ikon Inspector berulang kali dan mengira tombol rusak. Judul tugas di tabel terpotong padahal ada ruang kosong di kanan.
- **Rekomendasi Perbaikan:**
  1. Samakan perilaku & label `Ctrl+0` (mis. default `100%` atau tulis jujur `"Reset Scale (120%)"`) dan terapkan scale pada kontainer editor saja (atau beri nama jujur `"Skala Antarmuka"`).
  2. Pindahkan info engine SQLite ke Settings -> tab `"Data & Ekspor"` atau status diagnostik, jangan di titlebar utama.
  3. Ubah `PageInspectorRail` agar tampil sebagai overlay drawer pada layar `<1024px` (hapus `hidden lg:flex` ketika `inspectorOpen === true`).
  4. Posisikan tombol `"Buka"` di `TableView` secara `absolute right-1` saat hover/focus-within agar teks judul punya lebar penuh saat idle.
- **Risiko Regresi & Mitigasi:** Cek `verify_stage10_notion_parity.py:84-85` yang secara eksplisit mengasert `root_fs >= 18.5` (120% default scale) dan `verify_stage3.py:147` yang mengecek `backend-health-badge`; perbarui test terkait bersama perubahan UI jika disetujui.
- **Definition of Done & Cara Verifikasi:** Pada viewport `900x600`, klik tombol Inspector -> panel Info & Outline muncul; di `TableView`, judul `"Block editor engine"` tampil utuh tanpa terpotong tombol tersembunyi.
- **Dependensi:** Tidak ada.

---

### `[F-15]` Error Handling & Loading State Hilang pada Mutasi UI + `DbPool::acquire` Tanpa Timeout di Rust

- **Dimensi:** B (UX), H (Keandalan) | **Severity:** 🟡 High | **Effort:** M | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src-tauri/src/db/pool.rs` (baris 100–120)
  - `src-tauri/src/lib.rs` (baris 16–24, 61–62)
  - `src/features/workspace/Sidebar.tsx`, `PageView.tsx`, `DatabaseView.tsx`, `TrashView.tsx`, `CommandPalette.tsx`, `App.tsx`
- **Kutipan Kode Nyata:**
```rust
// src-tauri/src/db/pool.rs:100-112
    pub fn acquire(&self) -> NotmeResult<PooledConnection> {
        let mut guard = self.inner.connections.lock()
            .map_err(|_| NotmeError::Pool("database pool mutex poisoned".to_string()))?;
        while guard.is_empty() {
            guard = self.inner.available.wait(guard)
                .map_err(|_| NotmeError::Pool("database pool wait poisoned".to_string()))?;
        }
```
```tsx
// src/features/workspace/Sidebar.tsx:342-364
  const handleCreatePage = async (parentId: string | null = null) => {
    if (!activeWorkspaceId) return;
    const created = await tauriApi.createPage({ ... });
```
- **Penjelasan & Akar Masalah:**
  1. `DbPool::acquire` menunggu tanpa batas waktu (`wait` alih-alih `wait_timeout`). Jika 4 thread blocking sama-sama menahan koneksi atau terjadi lonjakan konkurensi, panggilan berikutnya hang selamanya. `lib.rs` memakai `.expect(...)` saat startup tanpa fallback pesan error OS native atau recovery.
  2. Hampir seluruh fungsi async mutasi UI (buat halaman, buat workspace, pindah drag-and-drop, ubah judul, tambah/hapus baris database, pulihkan sampah) tidak dibungkus `try/catch` dan tidak menonaktifkan tombol selama proses berjalan (*in-flight lock*).
- **Dampak & Skenario Kegagalan:** Double-click pada tombol `+` halaman baru menghasilkan dua halaman kembar. Bila terjadi error SQLite (`SQLITE_BUSY` / disk penuh), `unhandledrejection` terjadi diam-diam tanpa notifikasi ke pengguna, atau UI *optimistic* di `Sidebar.handleDragEnd` berubah urutan sementara backend gagal menyimpan.
- **Rekomendasi Perbaikan:**
  1. Ganti `available.wait(guard)` di `pool.rs` dengan `available.wait_timeout(guard, Duration::from_secs(10))` dan kembalikan `NotmeError::Pool("Database pool timeout")` bila timeout.
  2. Buat wrapper mutasi terpusat (atau `useMutation` TanStack Query) dengan `try/catch`, toast error ramah manusia, rollback optimistic state saat gagal, dan proteksi `isPending` terhadap klik ganda.
- **Risiko Regresi & Mitigasi:** Pastikan timeout pool cukup longgar (mis. 10 detik) untuk operasi batch impor besar.
- **Definition of Done & Cara Verifikasi:** Simulasi error pada `tauriApi.createPage` menampilkan toast error yang jelas tanpa unhandled promise rejection; klik cepat 2x pada tombol buat halaman tidak membuat halaman ganda.
- **Dependensi:** `F-01`, `F-06`.

---

### `[F-16]` Defisit Aksesibilitas: 10+ Aksi Hover-Only, Nested Interactive Element di Kanban, & CSS Reduced-Motion Parsial

- **Dimensi:** D (Aksesibilitas), C (UI) | **Severity:** 🟡 High | **Effort:** S | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src/features/database/views/BoardView.tsx` (baris 53–75)
  - `src/features/editor/NotmeEditor.tsx` (baris 512–523)
  - `src/components/ui/NotmeTitlebar.tsx` (baris 146–154)
  - `src/features/workspace/Sidebar.tsx` (baris 220–269)
  - `src/features/database/views/CalendarView.tsx` (baris 152–161), `TimelineView.tsx` (baris 191–210), `ListView.tsx` (baris 113–130)
  - `src/features/editor/nodes/*.tsx` (`MermaidView`, `EmbedView`, `ActionButtonView`, `ColumnsView`, `ToggleView`, `CalloutView`)
  - `src/styles/globals.css`
- **Kutipan Kode Nyata:**
```tsx
// src/features/database/views/BoardView.tsx:53-74
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onOpenRow(row)}
      className="group cursor-pointer ..."
    >
      <div className="flex items-start justify-between gap-2">
        <div className="font-medium text-[var(--notme-text-primary)]">{title}</div>
        <NotmeButton ... className="h-5 w-5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" ...>
```
- **Penjelasan & Akar Masalah:**
  1. `KanbanCard` menempelkan `useSortable` (`role="button"`, `tabIndex=0`) + `onClick` pada `<div>` terluar yang membungkus `<NotmeButton>` hapus di dalamnya — melanggar aturan WAI-ARIA *nested interactive elements* (screen reader & keyboard activation bermasalah).
  2. Lebih dari 10 tombol kontrol penting (hapus blok, hapus kartu, tambah item kalender, geser timeline, tutup tab, subhalaman) hanya terlihat lewat `opacity-0 group-hover:opacity-100` tanpa `group-focus-within:opacity-100` maupun `focus-visible:opacity-100`.
  3. `NotmeEditor.tsx:515` memakai `<span role="button" tabIndex={0}>` sebagai trigger `NotmeDropdown`.
  4. `globals.css` tidak menghentikan transisi/animasi CSS saat `@media (prefers-reduced-motion: reduce)` aktif.
- **Dampak & Skenario Kegagalan:** Pengguna keyboard atau pembaca layar tidak bisa menemukan/mengakses tombol hapus di blok/tabel/kalender/kanban, dan pengguna sensitif gerak masih melihat animasi CSS berputar/bergeser.
- **Rekomendasi Perbaikan:**
  1. Pisahkan drag handle khusus pada `KanbanCard` atau pindahkan klik kartu ke `<button>` judul (hindari nested button).
  2. Tambahkan `group-focus-within:opacity-100 focus-visible:opacity-100` pada seluruh tombol utilitas hover, atau tampilkan permanen dengan kontras lembut (`opacity-60 group-hover:opacity-100`).
  3. Ganti `<span role="button">` di `NotmeEditor.tsx:515` dengan `<NotmeButton>`.
  4. Tambahkan aturan `@media (prefers-reduced-motion: reduce)` di `globals.css`.
- **Risiko Regresi & Mitigasi:** Tes Playwright DnD di `BoardView`/`Sidebar` harus tetap bisa menyeret kartu via handle/sensor pointer.
- **Definition of Done & Cara Verifikasi:** Seluruh aksi di halaman utama, tabel, papan, kalender, dan blok editor dapat dicapai & diaktifkan hanya dengan `Tab`, `Shift+Tab`, `Enter`, dan `Space`; zero nested interactive elements di audit DOM.
- **Dependensi:** Tidak ada.

---

### `[F-17]` Celah Distribusi, Code Signing, Auto-Updater, CI/CD, Logging, & Dokumen Legal

- **Dimensi:** J (Observabilitas), K (Build/Rilis/Distribusi), L (Dokumentasi & Legal) | **Severity:** 🔵 Medium | **Effort:** L | **Status:** Terverifikasi
- **Lokasi / Bukti:** `src-tauri/tauri.conf.json`, `build installer.bat`, `src-tauri/src/lib.rs`, root workspace (absen `.github/`, `LICENSE`, `CHANGELOG.md`)
- **Kutipan Kode Nyata:**
```json
// src-tauri/tauri.conf.json:41-51
    "windows": {
      "nsis": {
        "installerIcon": "icons/installer-icon.ico",
        "uninstallerIcon": "icons/installer-icon.ico",
        "headerImage": "icons/nsis-header.bmp",
        "uninstallerHeaderImage": "icons/nsis-header.bmp",
        "sidebarImage": "icons/nsis-sidebar.bmp",
        "installMode": "currentUser",
        "languages": ["Indonesian", "English"]
      }
    }
```
- **Penjelasan & Akar Masalah:** Tidak ada Authenticode code signing pada `notme.exe` / `Notme_0.1.0_x64-setup.exe`, tidak ada `tauri-plugin-updater`, tidak ada file log diagnostik (`tauri-plugin-log` / `tracing-appender`), tidak ada workflow CI/CD GitHub Actions, serta belum ada file `LICENSE` dan atribusi lisensi dependensi pihak ketiga (`Third-Party Notices`). Selain itu, `NotmeTitlebar.tsx:58` menginisialisasi `isMaximized` ke `false` padahal `tauri.conf.json:21` membuka window dengan `"maximized": true`.
- **Dampak & Skenario Kegagalan:** Pengguna awam yang mengunduh installer akan dihadang peringatan biru Windows SmartScreen ("Windows protected your PC"). Bila terjadi error SQLite/WebView di perangkat pengguna, tidak ada file log yang bisa dikirim ke pengembang.
- **Rekomendasi Perbaikan:**
  1. Tambahkan `tauri-plugin-log` (rotasi log di `app_log_dir`) dan tombol "Buka Folder Log / Diagnostik" di Settings.
  2. Siapkan GitHub Actions CI (`typecheck`, `cargo test`, `cargo clippy`, `pytest`, `tauri build`).
  3. Tambahkan `LICENSE`, `CHANGELOG.md`, dan daftar lisensi dependensi (`cargo-about` / `bun` license report).
  4. Sinkronkan `isMaximized` pada mount di `NotmeTitlebar.tsx` menggunakan `win.isMaximized()`.
  5. Untuk rilis publik luas: siapkan sertifikat Authenticode (atau Azure Trusted Signing) serta `tauri-plugin-updater` dengan kunci publik/privat signature.
- **Risiko Regresi & Mitigasi:** Menambah `tauri-plugin-log` memerlukan penambahan permission di `capabilities/default.json`.
- **Definition of Done & Cara Verifikasi:** CI berjalan hijau di setiap PR/push; `NotmeTitlebar` menampilkan ikon Restore saat start maximized; log aplikasi tertulis di `%LOCALAPPDATA%/app.notme.workspace/logs`.
- **Dependensi:** `F-08`, `F-09`.

---

### `[F-18]` Kode Mati, Shadow Table `blocks` Write-Only, Duplikasi Logika, & File Referensi Besar di Root

- **Dimensi:** I (Arsitektur & Kualitas Kode), E (Performa) | **Severity:** 🔵 Medium | **Effort:** S | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src/App.tsx` (baris 25, 38–77) & `src/features/design-system/DesignSystemShowcase.tsx`
  - `src-tauri/src/db/repository.rs` (`list_blocks`, `replace_page_blocks`), `src/lib/tauri-api.ts:480`
  - `src/styles/globals.css` (baris 139–142, 161–163)
  - Root workspace: `AFFiNE-canary/`, `AFFiNE-canary.zip` (82.4 MB), `Notme — UI Design-project/`
- **Kutipan Kode Nyata:**
```tsx
// src/App.tsx:25
import { DesignSystemShowcase } from "@/features/design-system/DesignSystemShowcase";
```
```css
/* src/styles/globals.css:139-142 & 161-163 */
.notme-prosemirror ul[data-type="taskList"] li > div { flex: 1; min-width: 0; }
...
.notme-prosemirror ul[data-type="taskList"] li > div { flex: 1; }
```
- **Penjelasan & Akar Masalah:** `DesignSystemShowcase` (~14.8 KB) di-import secara statis padahal hanya dipakai di `?demo=ui`. `tauriApi.listBlocks` tidak pernah dipanggil di seluruh `src/`, sehingga tabel `blocks` hanya ditulis ulang setiap 350ms tanpa pernah dibaca (overhead I/O murni selain mengisi `search_index`). Mapping `Page` → `PageSummary` berulang di 8 file.
- **Dampak & Skenario Kegagalan:** Menambah ukuran bundle, memperlambat setiap save editor dengan penghapusan/penyisipan ratusan baris blok tak terpakai, serta memperbesar peluang inkonsistensi saat menambah field baru pada `PageSummary`.
- **Rekomendasi Perbaikan:**
  1. Lazy-load `DesignSystemShowcase` (atau hapus di build produksi).
  2. Ekstrak helper `toPageSummary(page: Page): PageSummary` ke `src/lib/tauri-api.ts` atau `stores/`.
  3. Evaluasi arsitektur FTS5 blok: indeks kata dari `plain_text` halaman atau pecah indeks blok secara cerdas di backend tanpa menulis ulang tabel `blocks` bila `blocks` tidak dibaca.
  4. Pindahkan arsip `AFFiNE-canary*` dan `Notme — UI Design-project*` keluar dari root folder repo.
- **Risiko Regresi & Mitigasi:** Pastikan unit test Rust `blocks_links_databases_snapshots_and_tags_work_end_to_end` tetap lulus jika API `blocks` dipertahankan.
- **Definition of Done & Cara Verifikasi:** `DesignSystemShowcase` tidak muncul di main chunk; `toPageSummary` hanya didefinisikan sekali; CSS duplikat dihapus.
- **Dependensi:** `F-02`, `F-09`.

---

### `[F-19]` Algoritma Diff Versi Berbasis `Set`, Formula Engine Terbatas, & Command Palette Search Tanpa Debounce

- **Dimensi:** A (Workflow), B (UX), E (Performa) | **Severity:** 🔵 Medium | **Effort:** S | **Status:** Terverifikasi
- **Lokasi / Bukti:**
  - `src/features/versions/VersionHistoryModal.tsx` (baris 25–53)
  - `src/features/database/databaseEngine.ts` (baris 201–260)
  - `src/features/database/views/ChartView.tsx` (baris 45–48)
  - `src/features/command-palette/CommandPalette.tsx` (baris 72–79)
- **Kutipan Kode Nyata:**
```ts
// src/features/versions/VersionHistoryModal.tsx:35-44
  const oldSet = new Set(oldLines);
  const newSet = new Set(newLines);
  const diff: DiffLine[] = [];
  for (const line of oldLines) {
    if (!newSet.has(line)) diff.push({ kind: "removed", text: line });
    else diff.push({ kind: "same", text: line });
  }
```
```ts
// src/features/database/views/ChartView.tsx:45-48
    const done = rows.filter(
      (r) => r.values.status === "Selesai" || r.values.done === true
    ).length;
    const inProgress = rows.filter((r) => r.values.status === "Dalam proses").length;
```
- **Penjelasan & Akar Masalah:**
  1. `buildLineDiff` menggunakan `Set`, sehingga jika ada 2 baris sama (mis. `- Selesai`) dan salah satunya dihapus, atau urutan paragraf diubah, diff melaporkan tidak ada perubahan.
  2. `evaluateFormula` tidak mendukung operator logika/perbandingan (`==`, `!=`, `<`, `>`), nilai checkbox boolean, atau fungsi bersarang.
  3. `ChartView` meng-hardcode nilai KPI `"Selesai"` & `"Dalam proses"` sehingga tidak bekerja akurat pada database kustom yang mengubah label/kolom statusnya.
  4. `CommandPalette` menembak `tauriApi.searchWorkspace` pada tiap karakter tanpa debounce (tidak seperti `GlobalSearchModal` yang sudah memakai debounce 120ms).
- **Dampak & Skenario Kegagalan:** Diff Riwayat Versi menyesatkan pengguna; formula seperti `if(prop("Selesai"), 10, 0)` gagal; mengetik cepat di `Ctrl+K` memicu query FTS5 berlebih.
- **Rekomendasi Perbaikan:**
  1. Ganti `buildLineDiff` dengan algoritma LCS (*Longest Common Subsequence*) atau library ringan seperti `diff` (`diffLines`).
  2. Tambahkan debounce 120ms pada `CommandPalette` query FTS5.
  3. Buat KPI `ChartView` dinamis mengikuti `groupProp` yang dipilih atau kolom `checkbox` / nilai terakhir `select` opsi.
- **Risiko Regresi & Mitigasi:** LCS pada dokumen sangat panjang (>5.000 baris) perlu guard batas baris agar UI modal tetap responsif.
- **Definition of Done & Cara Verifikasi:** Diff menampilkan baris duplikat/pindah posisi dengan benar; Command Palette menembak FTS5 setelah jeda 120ms; KPI chart beradaptasi saat kolom status diubah.
- **Dependensi:** Tidak ada.

---

## 9. Tabel Rekap Semua Temuan

| ID | Dimensi | Severity | Lokasi/Bukti | Masalah | Dampak | Rekomendasi | Effort | Status | Tahap Roadmap | Status Perbaikan |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :---: | :---: |
| `F-01` | A, H | 🔴 Blocker | `NotmeEditor.tsx:380-417` | Timer auto-save 350ms dibatalkan saat pindah halaman/unmount tanpa flush | Kehilangan ketikan terakhir secara diam-diam | Tambah `flushPendingSave()` pada unmount & close window | S | Terverifikasi | Tahap 1 | ☑ Selesai (Tahap 1) |
| `F-02` | A, F, H, I | 🔴 Blocker | `repository.rs:713`, `KnowledgeGraphView.tsx:323`, `PageView.tsx:291` | Split-brain `content_json` vs `blocks` vs `links` vs `snapshots`; `handleLinkMention` hapus link lain | Link Graph/Mention tertimpa hilang saat edit; restore snapshot bikin FTS5 blok basi | Jadikan `content_json` & transaksi backend satu sumber kebenaran; sinkronkan 2 arah | M | Terverifikasi | Tahap 1 | ☑ Selesai (Tahap 1) |
| `F-03` | A, H, I | 🔴 Blocker | `PageView.tsx:321`, `DatabaseView.tsx:91-116` | Deteksi DB via `title/icon`; side-effect mutasi dummy rows di `useQuery`; DB tanpa header aksi | Ubah ikon hilangkan DB; judul `"Sprint Board"` jadi DB; data fiktif Rina/Dika/Sari | Tambah kolom `kind` di tabel `pages`; hapus auto-seed dummy; tambah header aksi DB | M | Terverifikasi | Tahap 1 | ☑ Selesai (Tahap 1) |
| `F-04` | A, F, H, I | 🔴 Blocker | `useWorkspaceStore.ts`, `export-import.ts:321`, `InfiniteCanvasView.tsx` | Preferensi & tabs hilang tiap restart; JSON import buang DB/tag/snapshot/hierarki; Canvas/Sync di `localStorage` | Setting & sesi reset tiap tutup; restore backup kehilangan hampir semua data | Persistensi settings ke Zustand/SQLite; pindah Canvas/Sync/Template ke SQLite; full JSON restore | M | Terverifikasi | Tahap 1 | ☑ Selesai (Tahap 1) |
| `F-05` | G, K, L | 🟠 Critical | `tauri.conf.json:28`, `MermaidView.tsx:15`, `index.html:11` | `csp: null`, sanitasi SVG regex rentan XSS, runtime fetch Google Fonts | Potensi XSS → eskalasi IPC `fs`; bocor request eksternal di app offline | Set CSP ketat, pakai DOMPurify untuk SVG, bundle font lokal di `public/`/`@fontsource` | M | Terverifikasi | Tahap 1 | ☑ Selesai (Tahap 1) |
| `F-06` | E, H | 🟠 Critical | `TimelineView.tsx:68`, `TableView.tsx:181`, `WorkspaceShell.tsx:187` | Double `onUpdateCell` race condition di Timeline; cell edit DB tanpa debounce; split-pane tab sama | Hilang update `startDate` di Timeline; banjir SQLite write tiap ketik; overwrite di split-pane | Batch patch row values; debounce/blur pada input DB; cegah/sinkronkan page kembar di split | S | Terverifikasi | Tahap 1 | ☑ Selesai (Tahap 1) |
| `F-07` | A, B, H | 🟠 Critical | `repository.rs:321,343`, `TrashView.tsx:54,80`, `Sidebar.tsx:424` | `move_page` izinkan siklus; trash parent bikin child orphan; bulk delete tanpa konfirmasi; klaim 30 hari palsu; switch workspace tak reset tab | Subtree hilang dari sidebar; hapus permanen tak sengaja; tab nyasar antar workspace | Cek siklus di Rust; tangani child & tab saat trash/switch workspace; modal konfirmasi Trash | M | Terverifikasi | Tahap 1 | ☑ Selesai (Tahap 1) |
| `F-08` | J, F | 🟠 Critical | `tauri-api.ts:212`, `tests/verify_stage*.py` | 100% E2E hanya uji mock JS; `pytest tests/` collect 0; path hardcoded di stage 10 | Bug Rust IPC (`F-11`) lolos total dari E2E | Fix konvensi pytest, tambah Rust IPC tests, unit test Vitest, & E2E `tauri-driver` | M | Terverifikasi | Tahap 1 | ☑ Selesai (Tahap 1; `tauri-driver` native opsional) |
| `F-09` | E, G, K | 🟠 Critical | `CodeBlockView.tsx:31`, `EmbedView.tsx:83`, `PageView.tsx:255`, `dist/` | `dist/` membengkak 429 file (16.3 MB) akibat Shiki; media/cover base64 raksasa di JSON SQLite | Build gemuk; `notme.db` membengkak & lag saat auto-save 350ms | Pakai `shiki/core` (10 bahasa, 1 tema); simpan media ke `app_data_dir/assets/` | M | Terverifikasi | Tahap 1 | ☑ Selesai (Tahap 1) |
| `F-10` | A, F | 🟡 High | `PropertyEditorModal.tsx`, `ExportImportModal.tsx`, `export-import.ts:87,92`, `PageInspectorRail.tsx:43` | `Relation`/`Rollup` & `includeAttachments` palsu; Markdown export salah baca Math/Mermaid; HTML regex parser rusak; Unlinked Mentions salah | Konten rumus/diagram hilang saat ekspor; fitur menu tidak berfungsi | Nonaktifkan/implementasi `Relation`/`Rollup`; perbaiki AST exporter MD/HTML; perbaiki mentions | M | Terverifikasi | Tahap 2 | ☑ Selesai (Tahap 2) |
| `F-11` | A, G, H | 🟡 High | `repository.rs:189,293`, `PageView.tsx:583` | `Option::or` di Rust menolak penghapusan `cover_url`/`icon` (`null` diabaikan); kurang validasi JSON backend | Tombol "Hapus cover" gagal permanen di aplikasi desktop Tauri asli | Gunakan double-option / `PatchField` di Rust; validasi JSON & ukuran payload | S | Terverifikasi | Tahap 2 | ☑ Selesai (Tahap 2) |
| `F-12` | A, F | 🟡 High | `Sidebar.tsx:445`, `CommandPalette.tsx:273`, `CollectionsView.tsx:16`, `SlashCommandMenu.tsx:93`, `ActionButtonView.tsx:84`, `DatabaseView.tsx:225` | Memakai `toISOString().slice(0,10)` (UTC); ikon Jurnal tidak konsisten (`calendar` vs `📅`) | Jurnal harian & `/today` mundur 1 hari antara jam 00:00–06:59 WIB | Gunakan helper tanggal lokal `date-fns` terpusat & samakan ikon `"calendar"` | S | Terverifikasi | Tahap 2 | ☑ Selesai (Tahap 2) |
| `F-13` | A, B, C | 🟡 High | `CodeBlockView.tsx:90`, `FindInPageBar.tsx:40`, `PageView.tsx:118`, `ColumnsView.tsx`, `PeekPageModal.tsx` | CodeBlock scroll desync; FindInPage tanpa highlight & mati di split; Columns textarea datar; `setContent` reset cursor | Kode panjang susah diedit; Ctrl+F tak terlihat/mati di split | Wrapper scroll bersama di CodeBlock; dekorasi ProseMirror Find; transaksi blok native | M | Terverifikasi | Tahap 2 | ☑ Selesai (Tahap 2) |
| `F-14` | B, C | 🟡 High | `WorkspaceShell.tsx:123,513`, `App.tsx:194`, `PageInspectorRail.tsx:51`, `TableView.tsx:180` | Label Reset 100% vs aksi 120%; jargon SQLite di titlebar; Inspector hilang <1024px; sel NAMA terpotong tombol `Buka` | Kebingungan skala; tombol Inspector mati di jendela 900px; teks tabel terpotong | Konsistenkan label 100%/120%; jadikan Inspector drawer <1024px; posisi `Buka` absolute | S | Terverifikasi | Tahap 2 | ☑ Selesai (Tahap 2) |
| `F-15` | B, H | 🟡 High | `pool.rs:106`, `lib.rs:19,21`, `Sidebar.tsx`, `PageView.tsx`, `DatabaseView.tsx` | `DbPool::acquire` tanpa timeout; `lib.rs` `.expect()`; mutasi UI tanpa `try/catch` & anti double-click | Potensi deadlock pool; duplikasi halaman saat klik cepat; error senyap | Tambah `wait_timeout` di Rust; wrapper mutasi dengan loading lock & error toast | M | Terverifikasi | Tahap 2 | ☑ Selesai (Tahap 2) |
| `F-16` | D, C | 🟡 High | `BoardView.tsx:53`, `NotmeEditor.tsx:515`, `NotmeTitlebar.tsx:150`, `globals.css` | 10+ kontrol *hover-only* (`opacity-0`); nested button di Kanban; `span[role=button]` tanpa key handler; CSS tanpa `reduced-motion` | Tidak aksesibel via keyboard/screen reader/touch | Tambah `focus-within:opacity-100`; pisah drag handle Kanban; tambah `prefers-reduced-motion` | S | Terverifikasi | Tahap 2 | ☑ Selesai (Tahap 2) |
| `F-17` | J, K, L | 🔵 Medium | `tauri.conf.json`, `NotmeTitlebar.tsx:58`, root repo | Tanpa code signing, auto-updater, CI/CD, file log Rust, `LICENSE`; `isMaximized` awal salah | SmartScreen block Windows; sulit debug crash user; tombol maximize salah ikon | Tambah `tauri-plugin-log`, CI GitHub, `LICENSE`, sinkronisasi `isMaximized`, siapkan signing | L | Terverifikasi | Tahap 3 | ☑ Selesai (kecuali Authenticode/updater publik) |
| `F-18` | I, E | 🔵 Medium | `App.tsx:25`, `globals.css:139,161`, `repository.rs:396`, root repo | `DesignSystemShowcase` ter-bundle; tabel `blocks` write-only; duplikasi `PageSummary`/CSS; zip 82MB di root | Bundle berlebih, write amplification tiap 350ms, kode duplikat | Lazy-load showcase, hapus/optimalkan write `blocks`, ekstrak `toPageSummary` | S | Terverifikasi | Tahap 3 | ☑ Selesai (Tahap 3) |
| `F-19` | A, B, E | 🔵 Medium | `VersionHistoryModal.tsx:25`, `databaseEngine.ts:201`, `ChartView.tsx:45`, `CommandPalette.tsx:72` | Diff versi berbasis `Set`; formula tanpa pembanding/boolean; KPI chart hardcoded; Command Palette tanpa debounce | Diff keliru pada baris duplikat; KPI salah di DB kustom; spam query di `Ctrl+K` | Pakai LCS diff, tambah operator formula, KPI dinamis, debounce 120ms di `Ctrl+K` | S | Terverifikasi | Tahap 3 | ☑ Selesai (Tahap 3) |

---

## 10. Analisis Alur Kritis

### Alur Kritis 1: Menulis Catatan Baru, Sisipkan Blok Kaya, Pindah Halaman
1. Klik `+` di Sidebar (`Sidebar.tsx:616`) → **1 klik** → memanggil `createPage` (tanpa lock double-click, `F-15`) dan membuka tab baru.
2. Ketik judul → blur → `commitTitle` (`PageView.tsx:146`).
3. Klik editor → ketik `/mermaid` + Enter + edit teks + sisipkan gambar lokal 5 MB via `/image` (`EmbedView.tsx:83`).
   - **Titik Gesekan & Kegagalan:** Gambar diubah jadi ~6.7 MB base64 di `content_json` (`F-09`). Setiap ketikan berikutnya memicu `replacePageBlocks` menulis ulang JSON 6.7 MB ke SQLite.
4. Klik halaman lain di sidebar dalam <300 ms setelah mengetik kalimat penutup.
   - **Dead-End / Kegagalan:** Timer 350 ms dibatalkan di `useEffect` cleanup (`F-01`); kalimat terakhir hilang tanpa peringatan!

### Alur Kritis 2: Mengonversi Halaman ke Database & Mengelola Jadwal / Properti
1. Buka halaman kosong → klik `"Database"` di `quick-start-bar` (`PageView.tsx:650`) → **1 klik**.
   - **Kegagalan Struktural:** Halaman hanya diberi `icon: "database"` (`F-03`). Saat `DatabaseView` mount, ia menyuntikkan **6 baris tugas fiktif** (`Rina`, `Dika`, `Sari`) ke database user (`DatabaseView.tsx:106`).
2. Pindah ke tab `Timeline` → klik panah geser 1 hari (`TimelineView.tsx:196`) → **2 klik**.
   - **Kegagalan Data:** `shiftRowDates` memicu 2 `onUpdateCell` sekaligus dengan closure sama → perubahan `startDate` tertimpa oleh `dueDate` (`F-06`).
3. Klik `Properti` → `Tambah Properti` → pilih `Relation` atau `Rollup` (`PropertyEditorModal.tsx:45`) → Simpan.
   - **Dead-End:** Di tabel dan modal, kolom tersebut hanya berupa kotak input teks kosong tanpa fungsi relasi (`F-10`).
4. Ingin menghapus halaman database ke Sampah:
   - **Dead-End:** Tidak ada tombol Trash/Menu/Favorit pada halaman database (`PageView.tsx:323-329`); user harus mencarinya di Sidebar dan klik kanan!

### Alur Kritis 3: Membangun Jaringan Pengetahuan (`[[WikiLink]]` ↔ Knowledge Graph ↔ Trash)
1. Di Halaman A, ketik `[[Design` → pilih `Design System` → `NotmeEditor` menyimpan `wikiLink` dan memanggil `syncPageLinks` (setelah 350 ms).
2. Buka `Graph View` (`Sidebar.tsx:655`) → tarik handle dari Halaman B ke Halaman C (`KnowledgeGraphView.tsx:293`).
   - **Kegagalan Integrasi:** Edge tersimpan di tabel `links` SQLite, namun **tidak** ditulis ke `content_json` Halaman B (`F-02`). Begitu Halaman B diedit sedikit saja di editor, `NotmeEditor` menimpa tabel `links` dan memutus koneksi B → C!
3. Klik kanan halaman induk (`Projects`) di Sidebar → `Pindah ke Sampah` (`Sidebar.tsx:374`).
   - **Kegagalan Hierarki:** Sub-halaman `Notme Launch` & `Design System` tidak ikut masuk sampah melainkan mendadak melompat menjadi halaman root di sidebar (`F-07`).

### Alur Kritis 4: Backup Workspace (JSON/Markdown) & Pemulihan (Restore)
1. Klik ikon Ekspor (`PageView.tsx:435`) → pilih `JSON Backup` → centang `"Sertakan lampiran & blok kode"` dan `"Sertakan riwayat versi"` → klik `Ekspor sekarang`.
   - **Titik Gesekan:** `includeAttachments` tidak melakukan apa-apa (`F-10`); `includeHistory` hanya mengambil snapshot `activePage` bukan seluruh halaman (`F-10`).
2. Pilih `Markdown (.md)` pada halaman berisi Rumus LaTeX & Mermaid → ekspor.
   - **Kegagalan:** Blok Math dan Mermaid terekspor kosong (`$$\n\n$$`) akibat salah nama atribut (`F-10`).
3. Impor file `-backup.json` ke workspace lain:
   - **Kegagalan Fatal:** Seluruh database, row, tag, link, hierarki `parentId`, dan snapshot hilang dari hasil impor (`F-04`).

### Alur Kritis 5: Personalisasi & Penggunaan Harian (Restart App / Ganti Workspace)
1. Buka `Settings` → pilih `Gelap` + aksen `Rose` + font `Serif` + Scale `110%`.
2. Klik `Jurnal Hari Ini` pukul 00:30 WIB → dibuat catatan tanggal kemarin (`F-12`).
3. Tutup aplikasi dan jalankan ulang dari Start Menu Windows:
   - **Kegagalan:** Tema kembali ke `Terang`, aksen `Indigo`, font `Sans`, scale `120%`, tab & split-pane terbuka reset total ke tab awal (`F-04`).

---

## 11. Deteksi Prototype Smell

| Gejala Prototype Smell | Bukti Lokasi | Akar Penyebab | Keterkaitan dengan Kesan "Prototype Kebanyakan Fitur" | Temuan Terkait |
| :--- | :--- | :--- | :--- | :--- |
| **Data dummy hardcoded muncul di produksi** | `DatabaseView.tsx:106`, `databaseEngine.ts:347`, `InfiniteCanvasView.tsx:272` | Seeding demo dipakai langsung sebagai default saat komponen dibuat | Membuat setiap database baru / kanvas langsung terlihat seperti halaman demo | `F-03`, `F-04` |
| **Pengaturan UI & tab reset setiap restart** | `useWorkspaceStore.ts:83-114` | State store dibuat cepat tanpa lapisan persistensi ke SQLite/storage | Memberi kesan kuat bahwa aplikasi hanya sesi demo sementara | `F-04` |
| **Fitur di menu yang sebenarnya kosong (no-op / stub)** | `PropertyEditorModal.tsx:45-46`, `ExportImportModal.tsx:79`, `TrashView.tsx:80` | UI dicetak untuk paritas fitur Notion tanpa implementasi backend/eksekusi | Mengejar jumlah item menu (checklist paritas) dibanding kedalaman | `F-07`, `F-10` |
| **Deteksi tipe fitur dari string judul/ikon** | `PageView.tsx:321`, `CollectionsView.tsx:20` | Menghindari migrasi skema SQLite saat menambah fitur baru | Rapuh: ganti ikon atau judul merusak perilaku seluruh halaman | `F-03`, `F-12` |
| **Ketergantungan `localStorage` untuk data berharga** | `InfiniteCanvasView.tsx:264`, `EmbedView.tsx:19`, `templates.ts:14` | Bypass menulis command Rust + tabel SQLite saat iterasi fitur cepat | Data tercerai-berai, tidak terisolasi workspace, luput dari backup | `F-04` |
| **Tanpa proteksi double-click & tanpa `try/catch` mutasi** | `Sidebar.tsx`, `PageView.tsx`, `DatabaseView.tsx` | Fokus pada *happy path* saat demo Playwright | Terasa rapuh dan membiarkan error/duplikasi terjadi diam-diam | `F-15` |
| **Badge teknis developer di Titlebar** | `App.tsx:188-195` (`SQLite WAL · FTS5`) | Dipasang untuk memverifikasi stage awal backend (`verify_stage3.py`) | Mengingatkan pengguna bahwa ini build uji teknis, bukan produk jadi | `F-14` |
| **Kontrol & animasi tidak ramah keyboard / jendela minimum** | `BoardView.tsx:53`, `PageInspectorRail.tsx:51`, `TableView.tsx:188` | Pengujian visual hanya pada viewport lebar `1280x800` pakai mouse | Terasa kaku dan patah saat dipakai di laptop kecil atau via keyboard | `F-14`, `F-16` |

---

## 12. Akar Masalah Sistemik

Analisis lintas temuan menunjukkan **4 akar masalah sistemik** yang memicu mayoritas bug di atas:

1. **Pengembangan Berbasis "Stage Demo" dengan Mock Fallback sebagai Target Uji Utama (`F-08`, `F-11`, `F-14`):**
   - Seluruh suite Playwright menguji Vite preview mock in-memory alih-alih Tauri runtime asli. Akibatnya ketidaksesuaian kontrak Rust (`applyCover(null)`) dan kekurangan persistensi lintas restart tidak pernah tertangkap.
   - **Solusi Arsitektural:** Pisahkan test kontrak IPC & tambahkan Tauri WebDriver / integrasi Rust command test ke dalam pipeline wajib sebelum fitur dinyatakan selesai.

2. **Tidak Ada Single Source of Truth & Keengganan Memperbarui Skema SQLite (`F-02`, `F-03`, `F-04`, `F-18`):**
   - Fitur baru (Canvas, Synced Blocks, Custom Templates, Graph Positions, Page Kind, User Preferences) ditempelkan ke `localStorage`, Zustand memory, atau atribut string `icon`/`title` alih-alih melakukan migrasi SQLite v2.
   - **Solusi Arsitektural:** Tambah `002_workspace_state_and_assets.sql` di `migrations.rs` untuk menyimpan `pages.kind`, `canvases`, `synced_blocks`, `templates`, `workspace_preferences`, serta jadikan SQLite satu-satunya sumber kebenaran data persisten.

3. **Ketidakseragaman Mutasi Async & Tidak Adanya State Lifecycle Manager (`F-01`, `F-06`, `F-15`):**
   - Setiap komponen memanggil `tauriApi.*` langsung secara ad-hoc tanpa wrapper error boundary mutasi, debounce input, optimistic rollback, atau flush sebelum unmount.
   - **Solusi Arsitektural:** Standarkan seluruh mutasi melalui hook React Query terpusat (`usePageMutations`, `useDatabaseMutations`) dengan debounce terukur, antrean patch per-row, flush saat unmount, dan toast error seragam.

4. **Integrasi Paket Berat Tanpa Guard Keamanan & Bundle (`F-05`, `F-09`, `F-10`):**
   - Shiki, Mermaid, media file, dan font dimasukkan langsung ke pipeline default tanpa bundle trimming (`shiki/core`), tanpa penyimpanan aset berbasis file, dan tanpa CSP/DOMPurify.
   - **Solusi Arsitektural:** Terapkan kebijakan aset lokal (file di `app_data_dir/assets/`), CSP ketat di `tauri.conf.json`, font lokal, dan sanitasi DOMPurify untuk seluruh HTML/SVG dinamis.

---

## 13. Quick Wins

Diurutkan dari rasio **Dampak ke Rasa Produksi / Effort** tertinggi (semuanya ber-effort `S`):

1. **Perbaiki `UpdatePageInput` & `UpdateWorkspaceInput` di Rust (`F-11`):** Mendukung `null` untuk menghapus cover dan ikon halaman/workspace agar fitur yang sudah ada di UI benar-benar berfungsi di app Windows.
2. **Flush Pending Auto-Save saat Pindah Halaman / Tutup App (`F-01`):** Mencegah kehilangan data instan pada skenario paling sering dilakukan pengguna.
3. **Helper Tanggal Lokal Terpusat (`F-12`):** Ganti semua `toISOString().slice(0, 10)` dengan `format(new Date(), "yyyy-MM-dd")` dan samakan ikon Jurnal menjadi `"calendar"`.
4. **Perbaiki `TimelineView` Double-Update Race Condition & Tambah Debounce Input Tabel (`F-06`):** Ubah menjadi `onUpdateRowValues` batch patch dan debounce input teks di tabel.
5. **Perbaiki Atribut `formula` & `chart` di `tiptapDocToMarkdown` (`F-10`):** Memastikan ekspor Markdown tidak menghasilkan blok Math & Mermaid kosong.
6. **Perbaiki Layout Sel `TableView` (`Buka` absolute), `PageInspectorRail` Responsif `<1024px`, & Label `Ctrl+0` (`F-14`):** Menghilangkan teks tabel terpotong (seperti di screenshot resmi) dan membuat tombol Inspector bekerja di jendela `900px`.
7. **Bundle Font Lokal & Hapus Link `fonts.googleapis.com` (`F-05`):** Aplikasi langsung 100% offline sejati.
8. **Konfirmasi Hapus Permanen di `TrashView` + Hapus Klaim Palsu 30 Hari (`F-07`):** Mencegah kecelakaan penghapusan data permanen.

---

## 14. Roadmap Prioritas

### Diagram Dependensi Perbaikan

```mermaid
flowchart LR
    F08["F-08: Fix Test Suite & Tauri Contract Tests"] --> F11["F-11: Fix Rust Option::or & Validation"]
    F01["F-01: Flush Auto-Save"] --> F02["F-02: Unified Sync content_json/blocks/links"]
    F03["F-03: Page Kind Migration & Remove Dummy Seed"] --> F04["F-04: Persist Prefs, Canvas, Sync & Full JSON Restore"]
    F02 --> F04
    F06["F-06: Row Batch Patch & Debounce DB"] --> F03
    F07["F-07: Cycle Check, Trash Cascade & Confirm"] --> F03
    F09["F-09: Shiki Core + Asset Storage"] --> F05["F-05: Strict CSP + DOMPurify + Local Fonts"]
    F09 --> F10["F-10: Fix MD/HTML Export & Remove Stubs"]
    F04 --> F10
    F15["F-15: DbPool Timeout & Mutation Error Handling"] --> F06
    F16["F-16: Keyboard A11y & Reduced Motion"] --> F14["F-14: Responsive Fixes & Clean Labels"]
    F05 --> F17["F-17: Logging, CI, Signing & Updater"]
    F08 --> F17
```

### Tahap 1 — Blocker & Critical (Wajib Sebelum Rilis Produksi) · **Status: ☑ Selesai**
1. [x] **`F-01`** Flush auto-save 350ms saat pindah halaman, tutup tab, dan tutup window Tauri.
2. [x] **`F-03`** Migrasi SQLite v2 tambah `pages.kind`, pisahkan dokumen vs database secara tegas, hentikan auto-seed baris dummy di `useQuery`, lengkapi header aksi halaman database.
3. [x] **`F-02`** Sinkronisasi atomik `restore_snapshot` ke `blocks`/`links`/`search_index`; perbaiki `KnowledgeGraphView` & `handleLinkMention` agar tidak ditimpa `NotmeEditor`.
4. [x] **`F-04`** Persistensi seluruh preferensi user (tema, aksen, tipografi, scale, tab, DB views) dan pindahkan Canvas, Synced Blocks, Custom Templates ke SQLite; perbaiki full JSON Backup & Restore.
5. [x] **`F-06`** Perbaiki race condition `TimelineView` & tambahkan debounce input sel `TableView`/`DatabaseRowModal` + proteksi split-pane halaman kembar.
6. [x] **`F-07`** Cek siklus di `move_page`, tangani sub-halaman & tab aktif saat `trash_page`/ganti workspace, tambah konfirmasi hapus permanen di `TrashView` + `purge_expired_trash`.
7. [x] **`F-05`** Hapus `fonts.googleapis.com`, bundel `@fontsource` lokal, pasang DOMPurify di `MermaidView`/HTML ekspor, validasi `coverUrl`, aktifkan CSP ketat di `tauri.conf.json`.
8. [x] **`F-09`** Ganti `import("shiki")` ke `shiki/core` (10 bahasa, 1 tema) dan simpan media/cover sebagai file di `app_data_dir/assets/` via Tauri asset protocol.
9. [x] **`F-08`** Perbaiki konvensi `pytest` (`pytest.ini`), hapus path absolut test, tambah Rust IPC contract tests (`8 passed`); *catatan:* E2E `tauri-driver` native opsional masih menunggu runner Windows desktop khusus.

### Tahap 2 — High (Kualitas, Keandalan & Kepercayaan) · **Status: ☑ Selesai**
1. [x] **`F-11`** Perbaiki `PatchField<T>` di Rust agar `applyCover(null)` & hapus ikon berfungsi + validasi JSON & allowlist.
2. [x] **`F-12`** Sentralisasi tanggal lokal (`date-fns`) menggantikan `toISOString().slice(0, 10)` dan samakan ikon Jurnal `"calendar"`.
3. [x] **`F-15`** Tambah `wait_timeout(10s)` pada `DbPool::acquire`, graceful startup error di `lib.rs`, serta `try/catch` + in-flight lock + cooldown pada seluruh mutasi UI.
4. [x] **`F-10`** Perbaiki ekspor Markdown & HTML AST untuk seluruh custom node + tabel; hapus stub `Relation`/`Rollup` & fungsikan `includeAttachments`; perbaiki Unlinked Mentions via FTS5.
5. [x] **`F-13`** Sinkronisasi scroll horizontal `CodeBlockView`, highlight visual `FindInPageBar` + aktif di split-pane, transaksi ProseMirror untuk `moveTopLevelBlockTx`/`duplicateTopLevelBlockTx`.
6. [x] **`F-14`** Perbaiki responsivitas `PageInspectorRail` `<1024px`, layout sel `TableView`, konsistensi label `Ctrl+0` (`Reset Skala (120%)`), dan pindahkan jargon `SQLite WAL · FTS5` dari titlebar ke Pengaturan.
7. [x] **`F-16`** Aksesibilitas penuh keyboard (visibilitas tombol saat `focus-within`, pisah drag handle `KanbanCard`, ganti `span[role=button]` ke `NotmeButton`, tambah `@media (prefers-reduced-motion: reduce)`).

### Tahap 3 — Medium & Low (Polesan, Distribusi & Pertumbuhan) · **Status: ☑ Selesai**
1. [x] **`F-19`** Algoritma LCS line diff di `src/features/versions/diff.ts`, perluas operator formula & KPI dinamis `ChartView`, debounce 120ms di `CommandPalette`.
2. [x] **`F-18`** Lazy-load `DesignSystemShowcase`, ekstrak `toPageSummary`, hentikan spam write `blocks` tiap 350ms, hapus CSS duplikat *(arsip eksternal di `.gitignore` dipertahankan atas izin user)*.
3. [x] **`F-17`** Tambah `tauri-plugin-log` + tombol Folder Log, sinkronisasi `isMaximized` pada mount/resize titlebar, siapkan GitHub Actions CI, `LICENSE`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md` *(Authenticode & updater signing disiapkan untuk secrets rilis)*.

---

## 15. Checklist Go/No-Go Rilis

Rilis **GO (Internal / Beta Terkendali)** terpenuhi. Untuk rilis publik komersial skala luas, selesaikan 3 item bertanda `[ ]` di bawah:

### Integritas Data & Keandalan (Dimensi A, H)
- [x] **Zero Data Loss:** Ketikan terakhir sebelum pindah halaman/tab/tutup window dalam <100 ms diflush via `flushPendingSave` / `flushAllPendingEditorSaves` (`F-01`).
- [x] **Clearable Fields:** Menghapus cover & ikon halaman mengosongkan kolom SQLite via `PatchField::Clear` (unit test Rust lulus — `F-11`).
- [x] **No Fake/Stub Features:** Stub `Relation`/`Rollup` dihapus dari UI; `includeAttachments` bekerja; retensi Trash 30 hari berjalan via `purge_expired_trash` (`F-03`, `F-07`, `F-10`).
- [x] **Database Identity:** Halaman database memakai kolom `pages.kind` SQLite eksplisit dan tidak menyuntikkan baris dummy pada `useQuery` (`F-03`).
- [x] **Cycle & Trash Integrity:** `move_page` menolak siklus leluhur; trash induk & hapus permanen terkonfirmasi aman tanpa tab yatim (`F-07`).
- [x] **Pool Timeout & Error Recovery:** `DbPool::acquire` punya `wait_timeout(10s)`; seluruh mutasi UI punya `try/catch`, toast error, in-flight lock, dan rollback DnD (`F-15`).

### Persistensi & Portabilitas (Dimensi F, I)
- [x] **Preferensi & State Persisten:** Tema, aksen, tipografi, scale, tab terbuka, Canvas, Synced Blocks, dan view database tersimpan ke SQLite (`kv_store` / `002_workspace_state_and_assets.sql`) (`F-04`).
- [x] **Round-Trip Backup:** Ekspor JSON Backup → Impor ke workspace baru memulihkan pages + hierarki + databases + rows + tags + links + snapshots (`F-04`).
- [x] **Export MD/HTML Akurat:** Blok `mathBlock`, `mermaidBlock`, `toggle`, `table`, `columnsBlock`, `callout` terekspor utuh dan ter-sanitasi (`F-10`).
- [x] **Timezone Lokal:** Jurnal harian & `/today` memakai helper tanggal lokal `date-fns` (`src/lib/date.ts`) (`F-12`).

### Keamanan & Privasi Offline (Dimensi G)
- [x] **Strict CSP:** `tauri.conf.json` memiliki CSP ketat non-null tanpa `unsafe-eval` (`F-05`).
- [x] **XSS Hardened:** `MermaidView` & ekspor HTML memakai DOMPurify; `coverUrl` dan `BookmarkView` URL tervalidasi `isSafeMediaUrl`/`isSafeHttpUrl` (`F-05`).
- [x] **100% Offline Boot:** Zero request keluar ke `fonts.googleapis.com`; `@fontsource/inter` & `@fontsource/jetbrains-mono` dibundel lokal (`F-05`).

### Performa & Aksesibilitas (Dimensi C, D, E)
- [x] **Bundle & Asset Hygiene:** `shiki/core` dibatasi 10 bahasa & 1 tema; `DesignSystemShowcase` lazy-loaded (`16.74 kB`); media >0 KB di desktop disimpan sebagai file di `$APPDATA/assets/` (`F-09`, `F-18`).
- [x] **Responsif 900x600 & Keyboard:** `PageInspectorRail` drawer `<1024px`; tombol `focus-within:opacity-100` dan `KanbanCard` drag handle terpisah; `TableView` tidak memotong judul sel (`F-14`, `F-16`).

### Pengujian & Rilis (Dimensi J, K, L)
- [x] **Automated Suites Green:** `bun run typecheck`, `bun run build`, `cargo test` (`8/8`), `cargo clippy -- -D warnings`, dan `python -m pytest tests/ -v` (**40/40 passed**).
- [x] **Log & Legal:** `tauri-plugin-log` + tombol Folder Log aktif; `LICENSE`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md`, dan CI `.github/workflows/ci.yml` terpasang (`F-17`).
- [ ] **Public Distribution & Hardware Verification:** Eksekusi `tauri-driver` pada `notme.exe` fisik / uji instalasi & upgrade NSIS di Windows bersih + provisioning sertifikat Windows Authenticode & `TAURI_SIGNING_PRIVATE_KEY` (`F-08`, `F-17`).

---

## 16. Rencana Verifikasi

### 1. Tes Otomatis yang Perlu Dibuat
- **Rust (`src-tauri/src/`):**
  - Test `UpdatePageInput` & `UpdateWorkspaceInput` double-option (`Clear` vs `Unchanged` vs `Set`).
  - Test `move_page` menolak siklus 2-node dan 3-node (`A -> B -> C -> A`).
  - Test `restore_snapshot` memperbarui `blocks`, `links`, dan `search_index` FTS5.
  - Test `DbPool::acquire` mengembalikan `NotmeError::Pool` saat timeout (tidak deadlock).
- **Frontend Unit (Vitest / Bun Test):**
  - `export-import.test.ts`: round-trip JSON Backup (hierarki + DB + tags + snapshots), `tiptapDocToMarkdown` untuk 12 custom node + tabel, `pageToHtml` XSS escaping.
  - `databaseEngine.test.ts`: formula aritmetika, logika, tanggal, filter, sort.
  - `date.test.ts`: format tanggal lokal pada batas tengah malam UTC vs UTC+7.
- **Desktop E2E (Python + `pytest` + Playwright + `tauri-driver`):**
  - Konfigurasi `pytest.ini` agar `pytest tests/` mengeksekusi seluruh `verify_stage*.py` / `test_*.py`.
  - Suite E2E baru terhadap aplikasi Tauri terkompilasi (`tauri-driver` + Edge WebDriver) untuk menguji: auto-save flush sebelum pindah halaman, restart app mempertahankan tema/tab/halaman, hapus cover bertahan di SQLite, upload gambar ke `assets/`, ekspor/impor file nyata.

### 2. Metrik yang HARUS Diukur (Saat Ini Belum Terukur)

| Metrik | Cara Mengukur | Target Produksi |
| :--- | :--- | :--- |
| **Cold Start Time (Tauri Desktop)** | Ukur selisih timestamp proses `notme.exe` start → `notme-stage1-boot` visible di WebView2 | `< 1.000 ms` |
| **Ukuran `dist/` & Jumlah Chunk** | `bun run build` lalu ukur total file & size folder `dist/` | `< 40 file`, `< 4 MB` (tanpa font/asset berlebih) |
| **Latensi Auto-Save ke SQLite** | Instrumentation durasi IPC `update_page` + FTS5 pada workspace berisi 1.000 halaman | `p95 < 25 ms` |
| **Konsumsi RAM Idle & Beban Berat** | Windows Task Manager / `sysinfo` pada 1.000 halaman + 20 gambar di canvas/editor | `< 250 MB` idle, `< 450 MB` beban |
| **Ukuran `notme.db` setelah 50 Snapshot + 10 Media 5 MB** | Cek ukuran file `notme.db` di `%APPDATA%/app.notme.workspace/` setelah penyimpanan aset file terpisah | `< 10 MB` (media berada di `assets/`, bukan di DB JSON) |
| **Latensi Pencarian FTS5** | Benchmark Rust `search_workspace` pada 5.000 halaman x 500 kata | `p95 < 15 ms` |

### 3. Skenario Uji Manual Langkah-demi-Langkah (Pasca-Perbaikan)
1. **Uji Anti Data-Loss:** Buka Halaman A, ketik `"Kalimat terakhir sebelum pindah"`, segera (<100ms) klik Halaman B di sidebar, lalu klik tombol Back di titlebar. Pastikan `"Kalimat terakhir sebelum pindah"` muncul utuh. Ulangi dengan langsung menekan tombol Close `X` jendela aplikasi.
2. **Uji Persistensi Restart:** Ubah Tema ke `Gelap`, Aksen ke `Teal`, Font ke `Serif`, buka 3 tab + split-pane, tutup aplikasi penuh, jalankan kembali `notme.exe`. Pastikan seluruh tab, tema, dan font langsung pulih.
3. **Uji Database & Timeline:** Buat halaman baru → konversi ke Database (kosong tanpa baris dummy) → tambah 2 baris dengan `startDate` dan `dueDate` → di `TimelineView` klik geser maju 1 hari → muat ulang app → verifikasi kedua tanggal bergeser tepat +1 hari.
4. **Uji Cover Clear di Tauri Asli:** Tambah cover gradien pada halaman → tutup dan buka ulang (cover ada) → klik `Hapus cover` → tutup dan buka ulang (cover tetap hilang).
5. **Uji Keamanan Offline & XSS:** Putuskan koneksi internet laptop → jalankan `notme.exe` → pastikan tidak ada hang/error jaringan. Impor file JSON/Markdown berisi node Mermaid `<svg><foreignObject><img src=x onerror=alert(1)></foreignObject></svg>` → pastikan tidak muncul alert/eksekusi skrip.

---

## 17. Hasil Audit Ulang (Pasca Tahap 1–4B — 2026-12-06)

Setelah Tahap 1, 2, 3, serta pemantapan rilis Tahap 4A–4B diselesaikan, berikut perbandingan skor baseline terhadap hasil verifikasi terukur:

| Dimensi | Skor Baseline (2026-12-05) | Target Siap Rilis | **Skor Ulang (2026-12-06)** | Bukti Verifikasi Terukur |
| :--- | :---: | :---: | :---: | :--- |
| A. Workflow & Kematangan | `4.5` | `>= 8.5` | **`9.0`** | `test_stage11..15` + reparenting Sidebar (`move-page-modal`), DB `kind`, tanpa stub/dummy |
| B. UX | `6.0` | `>= 8.5` | **`9.0`** | Error toast seragam, cooldown double-click 350ms, konfirmasi Trash, debounce Palette 120ms |
| C. UI & Desain Visual | `7.5` | `>= 8.5` | **`9.0`** | Drawer `<1024px`, overlay `Buka` tabel, `CodeBlock` scroll sinkron, `GalleryView` Dark Mode |
| D. Aksesibilitas | `5.0` | `>= 8.0` | **`9.0`** | Audit WCAG DOM otomatis (Light Mode, Dark Mode, `900×600`), zero nested interactive, `reduced-motion` |
| E. Performa | `5.0` | `>= 8.5` | **`9.5`** | Lazy chunks, orphan asset GC, benchmark SQLite 1.000 hal (`update p95=3.91 ms`, `FTS5 p95=4.61 ms`) |
| F. Kompatibilitas & Integrasi | `4.5` | `>= 8.5` | **`9.0`** | AST ekspor MD/HTML penuh, round-trip JSON, timezone `date-fns`, Graph ↔ editor & Rust `PatchField` |
| G. Keamanan | `4.5` | `>= 8.5` | **`8.5`** | Strict CSP Tauri, DOMPurify, validasi URL/ekstensi/JSON, font lokal (`cargo audit` di CI) |
| H. Keandalan & Error | `4.0` | `>= 9.0` | **`9.5`** | Flush auto-save, pool timeout 10s, graceful startup error, cycle check, orphan asset GC saat hapus permanen |
| I. Arsitektur & Kualitas Kode | `6.5` | `>= 8.5` | **`9.0`** | SQLite `002` + `kv_store`, `toPageSummary`, `tsc --noEmit` & `cargo clippy -- -D warnings` exit 0 |
| J. Testing & Observabilitas | `4.0` | `>= 8.5` | **`8.5`** | **44/44 pytest**, **10/10 cargo test**, `tauri-plugin-log` + Settings Log (`tauri-driver` native pending) |
| K. Build, Rilis & Distribusi | `5.5` | `>= 8.0` | **`8.0`** | `vite build` + CI `.github/workflows/ci.yml` + panduan rilis; sertifikat Authenticode & updater publik |
| L. Dokumentasi, Legal & Dukungan | `5.5` | `>= 8.0` | **`9.5`** | `LICENSE`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md`, serta `README.md` lokasi DB/assets/log/backup |
| **Total Berbobot** | **`5.0`** | **`>= 8.5`** | **`9.0`** *(9.00)* | **44/44 pytest & 10/10 Rust test hijau; siap rilis internal & tinggal provisioning signing publik.** |

---

## 18. Batasan Audit

### Yang Tidak Bisa Dinilai Sepenuhnya dari Materi Saat Ini
1. **Perilaku Eksekusi Runtime `notme.exe` / Installer NSIS Fisik:** Di lingkungan audit ini tidak dilakukan instalasi interaktif `Notme_0.1.0_x64-setup.exe` di mesin Windows bersih tanpa toolchain dev, sehingga perilaku upgrade versi NSIS, uninstaller cleanup `%APPDATA%`, dan dialog WebView2 PDF print tidak diuji langsung secara visual.
2. **Suite Uji `verify_stage2.py` s/d `verify_stage8.py`:** Kode sumber seluruh test dibaca, namun eksekusi langsung pada sesi ini dijalankan pada `verify_stage1.py`, `verify_stage9_affine.py`, `verify_stage10_notion_parity.py` (11/11 passed), `bun run typecheck` (passed), `cargo test` (3/3 passed), dan `cargo clippy -- -D warnings` (passed).
3. **Skalabilitas Sebenarnya pada Dataset Besar:** Belum ada database benchmark berisi 1.000–5.000 halaman dan media nyata untuk mengukur konsumsi RAM WebView2 dan waktu parsing JSON.
4. **Audit CVE Transitive Dependencies (`cargo audit` / `bun audit`):** Tidak dijalankan terhadap database CVE daring terbaru pada sesi ini.

### Bagian "Belum Diaudit" (Di Luar Scope Aplikasi Notme)
- `AFFiNE-canary/` & `AFFiNE-canary.zip` (82.4 MB) — repositori referensi eksternal.
- `Notme — UI Design-project/` & `Notme — UI Design-project.zip` — arsip desain HTML/CSS eksternal.
- `src-tauri/gen/` — file skema Tauri yang di-generate otomatis.

### Materi Tambahan yang Dibutuhkan untuk Audit Lanjutan (Maks. 10)
1. Log hasil eksekusi `tauri-driver` E2E pada binary Windows `notme.exe` yang sudah terkompilasi.
2. Output `cargo audit` dan `osv-scanner` / pemeriksaan lisensi seluruh crate Rust & paket JS di `Cargo.lock` & `bun.lock`.
3. Sampel file `notme.db` berukuran besar (mis. 500+ halaman + lampiran) untuk profiling FTS5 & deserialisasi.
4. Hasil uji instalasi, upgrade (`v0.1.0` → `v0.1.1`), dan uninstall `Notme_0.1.0_x64-setup.exe` pada Windows 10/11 bersih.
5. Screenshot hasil ekspor PDF (print dialog WebView2) dan uji dark mode di seluruh view (`Gallery`, `Timeline`, `Calendar`, `Canvas`).

---

## 19. Lampiran

### A. Inventaris File / Modul yang Ditinjau
- **Root & Konfigurasi:** `package.json`, `bun.lock`, `index.html`, `vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `build installer.bat`, `.gitignore`, `README.md`, `OPTIMIZATION_REPORT.md`.
- **Frontend Core (`src/`):** `main.tsx`, `App.tsx`, `styles/tokens.css`, `styles/globals.css`, `stores/index.ts`, `stores/useCommandStore.ts`, `stores/useWorkspaceStore.ts`, `lib/cn.ts`, `lib/motion.ts`, `lib/theme.ts`, `lib/templates.ts`, `lib/export-import.ts`, `lib/tauri-api.ts`.
- **UI Primitives (`src/components/ui/`):** `index.ts`, `NotmeAccordion.tsx`, `NotmeBadge.tsx`, `NotmeButton.tsx`, `NotmeCheckbox.tsx`, `NotmeCommand.tsx`, `NotmeContextMenu.tsx`, `NotmeDropdown.tsx`, `NotmeErrorBoundary.tsx`, `NotmeFilePicker.tsx`, `NotmeInput.tsx`, `NotmeModal.tsx`, `NotmePopover.tsx`, `NotmeScrollArea.tsx`, `NotmeSelect.tsx`, `NotmeSkeleton.tsx`, `NotmeSwitch.tsx`, `NotmeTabs.tsx`, `NotmeTextarea.tsx`, `NotmeTitlebar.tsx`, `NotmeToast.tsx`, `NotmeTooltip.tsx`.
- **Features (`src/features/`):**
  - `command-palette/CommandPalette.tsx`, `search/GlobalSearchModal.tsx`, `templates/TemplateGalleryModal.tsx`, `versions/VersionHistoryModal.tsx`, `export/ExportImportModal.tsx`, `design-system/DesignSystemShowcase.tsx`.
  - `workspace/`: `WorkspaceShell.tsx`, `Sidebar.tsx`, `PageView.tsx`, `PageTagPicker.tsx`, `CollectionsView.tsx`, `TrashView.tsx`.
  - `editor/`: `NotmeEditor.tsx`, `SlashCommandMenu.tsx`, `FloatingToolbar.tsx`, `FindInPageBar.tsx`, `PageInspectorRail.tsx`, `PeekPageModal.tsx`, `WikiLinkMenu.tsx`, 12 extensions (`ActionButtonNode.ts`, `BookmarkNode.ts`, `CalloutNode.ts`, `CodeBlockNode.ts`, `ColumnsNode.ts`, `EmbedNode.ts`, `MathNode.ts`, `MermaidNode.ts`, `TableOfContentsNode.ts`, `TextColorMark.ts`, `ToggleNode.ts`, `WikiLinkNode.ts`), 10 node views (`ActionButtonView.tsx`, `BookmarkView.tsx`, `CalloutView.tsx`, `CodeBlockView.tsx`, `ColumnsView.tsx`, `EmbedView.tsx`, `MathView.tsx`, `MermaidView.tsx`, `TableOfContentsView.tsx`, `WikiLinkView.tsx`).
  - `database/`: `databaseEngine.ts`, `DatabaseView.tsx`, `DatabaseRowModal.tsx`, `PropertyEditorModal.tsx`, `views/TableView.tsx`, `views/BoardView.tsx`, `views/ListView.tsx`, `views/FormView.tsx`, `views/CalendarView.tsx`, `views/GalleryView.tsx`, `views/TimelineView.tsx`, `views/ChartView.tsx`.
  - `graph/`: `GraphAndCanvasWorkspace.tsx`, `KnowledgeGraphView.tsx`, `InfiniteCanvasView.tsx`.
- **Rust Backend (`src-tauri/`):** `Cargo.toml`, `tauri.conf.json`, `capabilities/default.json`, `build.rs`, `src/main.rs`, `src/lib.rs`, `src/error.rs`, `src/models/mod.rs`, `src/commands/mod.rs`, `src/db/mod.rs`, `src/db/pool.rs`, `src/db/migrations.rs`, `src/db/repository.rs`.
- **Tests & Visuals:** `tests/verify_stage1.py` s/d `tests/verify_stage10_notion_parity.py`, `docs/screenshots/*.png`, `tests/screenshots/*.png`.

### B. Inventaris Dependensi Utama + Catatan Risiko / Lisensi

| Paket / Crate | Versi | Layer | Catatan Risiko / Lisensi |
| :--- | :--- | :--- | :--- |
| `react` / `react-dom` | `^19.1.0` | Frontend | MIT. Versi modern, kompatibel dengan StrictMode. |
| `@tauri-apps/api` + plugins | `^2.7.0` / `2.x` | Frontend/IPC | Apache-2.0/MIT. `plugin-fs` perlu scope ketat & CSP aktif. |
| `@tiptap/*` | `^2.25.0` | Editor | MIT (core & starter-kit). Ekstensi kustom bergantung pada stabilitas ProseMirror schema. |
| `shiki` | `^3.7.0` | Editor | MIT. Memicu 200+ chunk grammar/tema di `dist/` (`F-09`). |
| `mermaid` | `^11.9.0` | Editor | MIT. Render SVG dinamis — wajib `securityLevel: "strict"` + DOMPurify (`F-05`). |
| `katex` | `^0.16.22` | Editor | MIT. `throwOnError: false` aman, tetap lindungi lewat CSP. |
| `@xyflow/react` | `^12.8.2` | Graph/Canvas | MIT. Bundle besar (digabung `vendor-flow-charts` 688 KB). |
| `recharts` | `^3.1.0` | Database Chart | MIT. Bergantung pada `ResponsiveContainer` (bisa warning jika ukuran kontainer 0px). |
| `@tanstack/react-query` & `table` | `^5.83.0` / `^8.21.3` | Data/Table | MIT. |
| `@radix-ui/react-*` | `1.x`–`2.x` | UI Primitives | MIT. Aksesibilitas portal baik; animasi exit dengan Framer Motion terpotong tanpa `AnimatePresence`. |
| `framer-motion` | `^12.23.6` | Animasi | MIT. Kurva bezier sudah bebas bounce. |
| `zustand` + `immer` | `^5.0.6` / `^10.1.1` | State | MIT. Belum memakai `persist` middleware (`F-04`). |
| `rusqlite` (`bundled`) | `0.32` | Rust DB | MIT (SQLite Public Domain). Kompilasi C SQLite bundled memperbesar waktu build awal & binary (`19.3 MB`), memberi kontrol FTS5 penuh. |
| `tokio`, `serde`, `thiserror`, `uuid`, `chrono` | `1`, `1`, `2`, `1`, `0.4` | Rust Core | MIT / Apache-2.0. |

*Catatan Legal:* Seluruh dependensi inti yang diperiksa dari manifest umumnya berlisensi permisif (MIT/Apache-2.0/Public Domain), namun audit lisensi transitif penuh dari `Cargo.lock` dan `bun.lock` **perlu verifikasi** dan belum ada file `LICENSE` atau `THIRD_PARTY_NOTICES` di repositori.

### C. Daftar TODO / FIXME / Kode Mati / Placeholder yang Ditemukan
1. **Stub / Placeholder Fungsional:**
   - `PropertyEditorModal.tsx:45-46` (`relation`, `rollup` — tidak memiliki backend/renderer relasi & rollup).
   - `ExportImportModal.tsx:79,316-320` (`includeAttachments` — state checkbox tidak pernah dipakai).
   - `TrashView.tsx:80` (klaim `"Halaman dihapus permanen otomatis setelah 30 hari"` — tidak ada implementasi).
   - `DatabaseView.tsx:106` + `databaseEngine.ts:347-410` (`getDefaultSprintRows` — 6 baris dummy Rina/Dika/Sari).
   - `InfiniteCanvasView.tsx:272-331` (`createDefaultNodes` — 4 kartu demo awal).
2. **Kode Mati / Redundan:**
   - `App.tsx:25,38-77` & `DesignSystemShowcase.tsx` (ter-bundle di produksi hanya untuk `?demo=ui`).
   - `Sidebar.tsx:127-128` (`case "calendar":` tidak pernah tercapai karena sudah ditangani `if (icon === "calendar")` di baris 106).
   - `src/features/index.ts` (barrel kosong `export {};`).
   - `globals.css:161-163` (duplikat selektor `.notme-prosemirror ul[data-type="taskList"] li > div`).
   - `tauriApi.listBlocks` (`src/lib/tauri-api.ts:480` — tidak pernah dipanggil di `src/`).
3. **Panic / Unwrap di Rust Non-Test:**
   - `src-tauri/src/lib.rs:19,21,62` (`.expect(...)` saat inisialisasi `app_data_dir`, DB pool, dan app run).
   - `src-tauri/src/db/pool.rs:31,39` (`.expect("pooled connection accessed after drop")`).
4. **Hardcoded Machine Path di Test:**
   - `tests/verify_stage10_notion_parity.py:12-14` (`C:\Users\Administrator\.gemini\antigravity\brain\282a01a2-...`).

### D. Glosarium Istilah
- **Tauri IPC:** Mekanisme komunikasi asinkron berbasis pesan JSON antara frontend WebView (`invoke`) dan backend Rust (`#[tauri::command]`).
- **SQLite WAL + FTS5:** *Write-Ahead Logging* (meningkatkan konkurensi baca-tulis) dan *Full-Text Search v5* (indeks pencarian teks penuh cepat di SQLite).
- **Split-Brain State:** Kondisi di mana dua atau lebih penyimpanan (mis. `content_json`, `links`, `localStorage`) menyimpan versi berbeda dari kebenaran yang sama sehingga saling menimpa.
- **CSP (Content Security Policy):** Kebijakan keamanan browser/WebView yang membatasi asal skrip, gaya, dan koneksi untuk menahan dampak serangan XSS.
- **Double-Option / `PatchField`:** Pola tipe Rust untuk membedakan antara *"field tidak diubah"* (`None`/`Unchanged`) dan *"field sengaja dikosongkan ke `NULL`"* (`Some(None)`/`Clear`).
- **NSIS:** *Nullsoft Scriptable Install System*, pembentuk installer `.exe` Windows yang dipakai Tauri bundler.

### E. Template Laporan Perbaikan per ID (Untuk Fase 4)

```markdown
### Laporan Perbaikan — [ID Temuan: F-XX]
- **Status:** ☐ Belum / ☐ Proses / ☑ Selesai
- **File yang Diubah:** `path/to/file`
- **Ringkasan Perubahan (Diff Logic):** ...
- **Dampak & Mitigasi Regresi:** ...
- **Bukti Verifikasi (Syntax / Unit / E2E / Manual):**
  - `bun run typecheck`: ...
  - `cargo test` / `cargo clippy`: ...
  - `pytest` / Playwright / Tauri: ...
- **Perubahan Skor Dimensi:** ...
```
