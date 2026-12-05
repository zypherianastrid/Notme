# Changelog

All notable changes to Notme Workspace will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-06

### Added & Improved
- **Data Integrity & Persistence:**
  - Immediate pending auto-save flush on page switch, unmount, tab close, and Tauri window close (`F-01`, `src/features/editor/flushSaves.ts`).
  - Explicit `pages.kind` SQLite migration (`002_workspace_state_and_assets.sql`), transactional snapshot restoration synced with `search_index` FTS5 and bi-directional links (`F-02`, `F-03`).
  - SQLite KV persistence (`kv_store`) for UI preferences, tabs, database view configs, Infinite Canvas, Synced Blocks, Custom Templates, and full JSON Backup & Restore (`F-04`).
  - Local file storage for uploaded covers/media under `$APPDATA/assets/` via Tauri asset protocol plus automatic & on-demand orphan asset garbage collection (`purge_orphan_assets`) (`F-09`).
- **Security & Offline Hardening:**
  - Removed external Google Fonts fetch, bundled `@fontsource/inter` and `@fontsource/jetbrains-mono` locally, enabled strict Tauri CSP, and sanitized dynamic HTML/SVG via `dompurify` (`F-05`).
  - Ancestor cycle rejection on `move_page`, cascade trash/tab cleanup, permanent delete confirmation, and configurable 30-day trash retention purge (`purge_expired_trash`) (`F-07`).
- **Reliability, Export & Accessibility:**
  - Three-state `PatchField` in Rust so clearing page covers and icons persists cleanly, plus backend JSON/theme/accent validation (`F-11`), bounded `wait_timeout(10s)` in `DbPool::acquire`, and graceful startup error handling (`F-15`).
  - Local timezone date helpers (`date-fns`) replacing UTC `toISOString().slice(0, 10)` (`F-12`).
  - AST-based Markdown/HTML exporters supporting custom TipTap blocks and tables, working `includeAttachments` toggle, FTS5-backed Unlinked Mentions, and removal of stub properties (`F-10`).
  - Shared horizontal scroll wrapper in `CodeBlockView`, ProseMirror visual search highlighting in Split-Pane & single-pane (`FindHighlightExtension`), native ProseMirror block move/duplicate transactions (`F-13`), and Sidebar nested reparenting (`Pindahkan ke...`).
  - Responsive `<1024px` Inspector drawer, accessible keyboard `focus-within` controls, separated Kanban drag handles, `@media (prefers-reduced-motion: reduce)`, Dark Mode adaptive `GalleryView`, and automated WCAG DOM verification (`F-14`, `F-16`).
- **Performance, Polish & Observability:**
  - Ordered LCS line diff in Version History (`src/features/versions/diff.ts`), expanded relational formula parser (`==`, `!=`, `<`, `>`, `&&`, `||`, `!`, boolean, nested functions), dynamic `ChartView` KPIs, and 120ms debounced FTS5 lookup in Command Palette (`F-19`).
  - Lazy-loaded `DatabaseView`, `ChartView`, modals (`ExportImportModal`, `TemplateGalleryModal`, `VersionHistoryModal`), `GraphAndCanvasWorkspace`, and `DesignSystemShowcase`; centralized `toPageSummary`; eliminated 350ms `blocks` rewrite spam (`F-18`).
  - Added `tauri-plugin-log` with log file rotation and Settings diagnostic log folder button, titlebar `isMaximized` sync, GitHub Actions CI workflow, `LICENSE`, and `THIRD_PARTY_NOTICES.md` (`F-17`).

## [0.1.0] - 2026-12-05

### Added
- Initial Notme desktop workspace release (`v0.1.0`) with TipTap block editor, relational databases (8 views), knowledge graph, infinite canvas, SQLite WAL + FTS5 storage, and Windows x64 NSIS installer.
