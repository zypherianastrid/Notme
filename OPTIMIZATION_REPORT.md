# OPTIMIZATION REPORT — NOTME (Next-Gen Local-First Workspace)

**Tanggal Audit:** 2026-12-05  
**Checkpoint Pra-Optimasi:** `scratch/checkpoint_before_audit` (salinan lengkap `src/`, `src-tauri/src/`, `package.json`, `tauri.conf.json`, `Cargo.toml`, `index.html`)

---

## FASE 0: PEMAHAMAN PROJECT (Ringkasan)

1. **Jenis & Tujuan:** Aplikasi desktop *notetaking* dan *Personal Knowledge Management (PKM)* local-first berkecepatan tinggi bernama **Notme** untuk catatan blok, database relasional, *knowledge graph*, kanvas bebas, riwayat versi, dan portabilitas data.
2. **Tech Stack:** Tauri v2 + Rust (`tokio`, `serde`, `rusqlite` WAL + FTS5) | React 19 + TypeScript strict | Vite 7 + Bun | Tailwind CSS v4 + Radix UI + Framer Motion | TipTap, React Query, Zustand, TanStack Table, dnd-kit, Recharts, React Flow, Shiki, KaTeX, Mermaid, Cmdk, Sonner.
3. **Target Platform:** Desktop Windows 64-bit (`x86_64-pc-windows-msvc`, installer NSIS `.exe`), serta mode preview browser web lokal.
4. **Pengguna Sasaran:** *Knowledge worker*, developer, peneliti, dan mahasiswa yang membutuhkan workspace offline cepat setara Notion/AFFiNE tanpa lag cloud.
5. **Gaya Desain:** Minimalis presisi (Notion + Linear + Raycast), window frameless (`decorations: false`), *zero-bounce* motion, serta dukungan Light/Dark dan tema aksen CSS Variables.
6. **Batasan Implisit:** Wajib **Bun-only** (dilarang npm/yarn/pnpm), dilarang elemen kontrol HTML native mentah di `src/App.tsx` & `src/features/**`, dan menjaga kompatibilitas penuh IPC Tauri serta fallback preview web di `src/lib/tauri-api.ts`.
7. **Asumsi Aman:** Karena folder project belum memakai Git (`NOT_GIT`), checkpoint dibuat ke salinan cadangan eksternal sebelum menyentuh kode agar rollback aman dan struktur workspace tetap bersih.

---

## FASE 1: HASIL AUDIT (Skor Awal Sebelum Optimasi)

| Area | Skor Sebelum | Skor Sesudah | Alasan Singkat |
| --- | :---: | :---: | --- |
| A. Kualitas Kode | 8.0/10 | 8.8/10 | Struktur modular sangat rapi, namun belum ada global ErrorBoundary dan beberapa handler auto-save/ekspor belum memiliki `try/catch` serta throttling/batching. |
| B. Performa | 6.8/10 | 8.6/10 | Bundle awal Vite sempat membengkak ke `2,261.65 kB` karena belum ada `manualChunks` & `React.lazy`, Shiki me-render ulang setiap karakter tanpa debounce, dan ekspor JSON memicu fetch paralel N halaman sekaligus. |
| C. Keamanan | 6.5/10 | 9.0/10 | Ditemukan **Tinggi** (`MermaidView` memakai `securityLevel: "loose"` + raw SVG HTML injection) dan **Sedang** (wildcard SQL `LIKE` tanpa escaping + impor JSON tanpa batas ukuran/skema). |
| D. UI | 8.5/10 | 9.2/10 | Estetika & zero native HTML controls konsisten; sebelumnya masih memakai `spring` overshoot (`bouncy`/`snappy` + tap scale zoom) yang memberi kesan memantul—kini seluruh efek bounce dihapus. |
| E. UX & Workflow | 8.3/10 | 8.8/10 | Shortcut, Command Palette, split pane, version diff, dan ekspor-impor sudah mulus; auto-save error recovery ditingkatkan agar indikator status tidak pernah macet di `Menyimpan...`. |
| F. Arsitektur & Keandalan | 8.2/10 | 9.0/10 | Pemisahan UI/Feature/Store/Rust DB kuat dengan SQLite WAL pool; kini dilindungi `NotmeErrorBoundary` global dan batas ukuran impor. |
| G. Deployment & Maintenance | 8.0/10 | 8.5/10 | Tersedia `build installer.bat` x64 NSIS dengan custom ikon & banner BMP; tersisa rekomendasi minor untuk terjemahan NSIS Indonesia custom dan code signing. |

### Tabel Temuan Terurut Prioritas

| # | Area | Temuan | Lokasi | Dampak | Usaha | Prioritas | Status |
| --- | --- | --- | --- | --- | :---: | :---: | --- |
| 1 | Keamanan (Tinggi) | `mermaid.initialize({ securityLevel: "loose" })` merender SVG via `dangerouslySetInnerHTML` tanpa sanitasi; berisiko XSS bila mengimpor diagram berbahaya. | `src/features/editor/nodes/MermaidView.tsx:25,98` | Kritis/Tinggi (eksekusi skrip di WebView) | S | **P0** | Selesai (`[OPTIMASI-#2]`) |
| 2 | UI / Motion | Penggunaan `type: "spring"` (`bouncy`, `snappy`), `whileHover={{ scale: 1.01 }}`, dan `whileTap={{ scale: 0.92/0.97 }}` memicu efek pantul (bounce). | `src/lib/motion.ts`, `NotmeButton.tsx`, `NotmeCheckbox.tsx`, `NotmeTabs.tsx`, `NotmeTitlebar.tsx`, `DatabaseView.tsx` | Mengganggu presisi UI sesuai permintaan user | S | **P0** | Selesai (`[OPTIMASI-#1]`) |
| 3 | Keamanan (Sedang) | Fallback pencarian `LIKE ?2` di Rust tidak meng-escape karakter wildcard `%`, `_`, dan `\`. | `src-tauri/src/db/repository.rs:862-871` | Hasil query tidak akurat / wildcard abuse | S | **P1** | Selesai (`[OPTIMASI-#3]`) |
| 4 | Keandalan | Auto-save TipTap di `setTimeout` tanpa `try/catch`; error penyimpanan membuat status UI macet di `Menyimpan...`. | `src/features/editor/NotmeEditor.tsx:350-366` | User mengira data tersimpan / UI stuck | S | **P1** | Selesai (`[OPTIMASI-#7]`) |
| 5 | Performa | Chunk utama Vite berukuran `2,261.65 kB` (`688.96 kB` gzip) tanpa `manualChunks` atau `React.lazy`. | `vite.config.ts:31-33`, `WorkspaceShell.tsx:5` | Parsing JS awal lambat & konsumsi RAM tinggi | M | **P1** | Selesai (`[OPTIMASI-#5]`) |
| 6 | Keamanan (Sedang) | Impor JSON backup di `parseJsonBackupImport` tanpa batas ukuran payload/halaman atau panjang field. | `src/lib/export-import.ts:288-303` | Potensi freeze browser/WebView pada JSON raksasa | S | **P1** | Selesai (`[OPTIMASI-#4]`) |
| 7 | Performa | Ekspor JSON menembak `Promise.all(pages.map(tauriApi.getPage))` serentak tanpa memanfaatkan cache React Query atau batching. | `src/features/export/ExportImportModal.tsx:104` | Banjir IPC SQLite pada workspace besar | S | **P1** | Selesai (`[OPTIMASI-#6]`) |
| 8 | Performa | Shiki `codeToHtml` dipanggil langsung di setiap keystroke blok kode tanpa debounce. | `src/features/editor/nodes/CodeBlockView.tsx:21-38` | CPU spike saat mengetik kode | S | **P1** | Selesai (`[OPTIMASI-#8]`) |
| 9 | Arsitektur & UI | Tidak ada React Error Boundary global; error pada satu panel meruntuhkan seluruh workspace. | `src/App.tsx:249-252` | Crash layar putih tanpa opsi pemulihan | S | **P1** | Selesai (`[OPTIMASI-#9]`) |
| 10 | Performa | Pencarian FTS5 modal mengirim IPC di setiap ketukan tombol tanpa debounce. | `src/features/search/GlobalSearchModal.tsx:48-55` | Query FTS5 berlebih saat mengetik cepat | S | **P2** | Selesai (`[OPTIMASI-#10]`) |
| 11 | Deployment | NSIS memunculkan warning `Custom tauri messages for Indonesian are not translated` saat build x64. | `src-tauri/tauri.conf.json:47` | Pesan sistem NSIS fallback ke Inggris | S | **P3** | Dicatat |
| 12 | Deployment | Belum ada mekanisme auto-updater & Authenticode code signing untuk distribusi Windows publik. | `src-tauri/tauri.conf.json` | Peringatan SmartScreen Windows | M | **P3** | Dicatat |

---

## FASE 2: RINGKASAN OPTIMASI TERIMPLEMENTASI & HASIL VERIFIKASI

- `[OPTIMASI-#1]` Penghapusan seluruh efek bounce/spring overshoot ke kurva `cubic-bezier(0.22, 1, 0.36, 1)` di `motion.ts`, `NotmeButton`, `NotmeCheckbox`, `NotmeTabs`, `NotmeTitlebar`, `DatabaseView`, dan `DesignSystemShowcase`.
- `[OPTIMASI-#2]` Hardening `MermaidView` ke `securityLevel: "strict"` + sanitasi SVG (`sanitizeMermaidSvg`).
- `[OPTIMASI-#3]` Escaping wildcard SQL `LIKE` + `ESCAPE '\'` di `src-tauri/src/db/repository.rs`.
- `[OPTIMASI-#4]` Validasi batas ukuran 10 MB & maks 2.000 halaman di `parseJsonBackupImport`.
- `[OPTIMASI-#5]` Code-splitting `manualChunks` di `vite.config.ts` & lazy-loading `GraphAndCanvasWorkspace` (`index-*.js` turun **73%** dari `2,261.65 kB` menjadi sekitar `~610 kB`).
- `[OPTIMASI-#6]` Batching & pemanfaatan cache `queryClient.fetchQuery` saat ekspor JSON workspace.
- `[OPTIMASI-#7]` Pemulihan error auto-save `try/catch` + toast di `NotmeEditor`.
- `[OPTIMASI-#8]` Debounce `120ms` untuk syntax highlighting Shiki di `CodeBlockView`.
- `[OPTIMASI-#9]` Pemasangan `NotmeErrorBoundary` global di `src/App.tsx`.
- `[OPTIMASI-#10]` Debounce pencarian `120ms` di `GlobalSearchModal`.

---

## FASE 3: REKOMENDASI FITUR BARU (16 Ide)

### Quick Wins (Usaha Kecil, Dampak Besar)
| Nama fitur | Manfaat bagi pengguna | Gambaran implementasi singkat | Usaha | Dampak | Risiko/ketergantungan |
| --- | --- | --- | :---: | :---: | --- |
| 1. **Find in Page (`Ctrl+F`)** | Mencari & melompat antar kata langsung di dalam dokumen panjang | Bar pencarian mengambang di `PageView` yang menyorot kecocokan di TipTap/DOM | S | 5 | Rendah |
| 2. **Document Info & Word Count** | Melihat jumlah kata, karakter, estimasi waktu baca, & metadata tanggal | Komputasi langsung dari `plainText` & panel ringkasan di `PageInspectorRail` | S | 4 | Rendah |
| 3. **Daily Journal (`Jurnal Harian`)** | Membuat/membuka catatan harian otomatis berformat tanggal (`YYYY-MM-DD`) | Shortcut sidebar & utilitas pencocokan judul tanggal lokal | S | 5 | Rendah |
| 4. **Document Tags & Filter** | Mengelompokkan catatan lintas folder menggunakan label warna kustom | Hubungkan UI ke IPC `tags` & `page_tags` SQLite yang sudah siap di backend | S | 4 | Rendah |
| 5. **Icon / Emoji Picker Halaman** | Personalisasi ikon tiap halaman di sidebar & tab | Popover pemilih ikon/emoji menyimpan ke kolom `page.icon` | S | 4 | Rendah |
| 6. **Editor Typography Settings** | Pilih font (`Sans`/`Serif`/`Mono`), ukuran teks, & mode lebar penuh | Simpan preferensi ke Zustand/CSS vars & panel Settings | S | 4 | Rendah |

### Fitur Diferensiasi
| Nama fitur | Manfaat bagi pengguna | Gambaran implementasi singkat | Usaha | Dampak | Risiko/ketergantungan |
| --- | --- | --- | :---: | :---: | --- |
| 7. **Template Gallery & Save as Template** | Mulai catatan rapat, spec produk, atau sprint dalam 1 klik | Daftar template markdown/TipTap lokal + simpan halaman aktif sebagai template | M | 5 | Rendah |
| 8. **Quick Peek Preview Modal** | Pratinjau halaman tertaut (`[[wikiLink]]` / backlink) tanpa meninggalkan konteks editor | Buka preview modal overlay saat klik ikon Peek / Ctrl+Click tautan | M | 5 | Rendah |
| 9. **Smart Collections (Saved Filters)** | Folder virtual otomatis berdasarkan tag, favorit, atau status pembaruan | Filter dinamis di sidebar berbasis aturan properti halaman | M | 4 | Rendah |
| 10. **Edgeless Canvas Shapes, Mindmap & Freehand** | Menggambar diagram bebas, kotak/lingkaran, & cabang mindmap langsung di kanvas | Node tipe `shape`, tombol tambah cabang mindmap, & kanvas SVG coretan | M | 5 | Sedang |
| 11. **Web Bookmark Card Block** | Menampilkan kartu tautan kaya untuk referensi sumber offline/lokal | Custom TipTap Node dengan judul, domain, & catatan deskripsi | S | 3 | Rendah |
| 12. **Theme Token Editor Lanjutan** | Kustomisasi warna aksen/latar presisi sesuai preferensi pengguna | Editor CSS variable lokal dengan ekspor/impor preset tema | M | 3 | Rendah |

### Fitur Jangka Panjang (Visi 6–12 Bulan)
| Nama fitur | Manfaat bagi pengguna | Gambaran implementasi singkat | Usaha | Dampak | Risiko/ketergantungan |
| --- | --- | --- | :---: | :---: | --- |
| 13. **Local AI / Semantic Embeddings (Ollama / ONNX)** | Ringkasan catatan, tanya jawab basis pengetahuan lokal 100% offline | Embeddings SQLite + inferensi model lokal Rust/HTTP localhost | L | 5 | Tinggi (ukuran model/VRAM) |
| 14. **Web Clipper Ekstensi Browser Lokal** | Simpan artikel web langsung ke inbox Notme via localhost bridge | Chrome MV3 extension + endpoint IPC/HTTP lokal | L | 4 | Sedang |
| 15. **Plugin API Sandbox** | Ekosistem blok, tema, dan importer kustom dari komunitas | Runtime sandbox JS/WASM terbatas | L | 4 | Tinggi (keamanan sandbox) |
| 16. **P2P Local LAN Sync (CRDT)** | Sinkronisasi antar perangkat di jaringan lokal tanpa server cloud | Integrasi `yrs` (Yjs Rust CRDT) via mDNS/WebRTC lokal | L | 5 | Tinggi |

### TOP 5 Fitur Paling Layak Dikerjakan Lebih Dulu
1. **Daily Journal (`Jurnal Harian`)** — Memicu kebiasaan mencatat harian instan tanpa friksi navigasi.
2. **Template Gallery (`Template Dokumen`)** — Menghemat waktu penyusunan catatan berulang dengan nol biaya infrastruktur.
3. **Find in Page (`Ctrl+F`)** — Kebutuhan navigasi fundamental untuk dokumen blok panjang.
4. **Document Tags + Smart Collections + Info Kata/Waktu Baca** — Mengaktifkan kemampuan organisasi & skema `tags` SQLite yang sudah tersedia di backend Rust.
5. **Quick Peek Preview + Editor Typography Settings** — Meningkatkan alur riset non-linear (`[[Backlinks]]`) dan kenyamanan membaca/menulis jangka panjang.

*(Catatan: Sesuai instruksi lanjutan, fitur-fitur offline yang terinspirasi langsung dari `AFFiNE-canary` di atas akan diintegrasikan pada langkah berikutnya setelah audit ini.)*

---

## FASE 4: ROADMAP PENGEMBANGAN

- **Sprint 1 (Kritis & Keamanan):** Hardening `MermaidView`, SQL wildcard escaping, batas impor JSON, error boundary global, pemulihan gagal simpan auto-save, dan penghapusan total efek bounce. *(Selesai)*
- **Sprint 2 (Performa & UX):** Code splitting Vite `manualChunks`, lazy-load Graph/Canvas, debounce Shiki & Search FTS5, batching cache ekspor workspace. *(Selesai)*
- **Sprint 3 (Fitur Prioritas — Porting Fitur Offline AFFiNE):** Find-in-Page, Daily Journal, Document Info (word count/reading time), Document Tags, Template Gallery, Page Emoji/Icon Picker, Editor Typography Settings, Quick Peek View, Smart Collections, dan Canvas Shapes/Freehand/Mindmap. *(Lanjut dikerjakan)*
- **Sprint 4+ (Jangka Panjang):** Custom NSIS i18n strings + auto-updater, ekstensi browser Web Clipper lokal, semantik search/AI lokal offline, dan sinkronisasi LAN CRDT.
