import { useEffect, useRef, type ReactNode } from "react";
import type { Editor } from "@tiptap/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  BarChart2,
  Bookmark,
  Calendar,
  CalendarPlus,
  CheckSquare,
  ChevronRight,
  Clock,
  Code2,
  Columns2,
  Columns3,
  Columns4,
  Copy,
  CopyPlus,
  Database,
  FileAudio,
  FilePlus2,
  FileText,
  FileVideo,
  GanttChart,
  GitBranch,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Highlighter,
  Image as ImageIcon,
  Kanban,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Lightbulb,
  Link2,
  List,
  ListCollapse,
  ListOrdered,
  ListTree,
  Minus,
  Navigation,
  Palette,
  Paperclip,
  Pilcrow,
  PlaySquare,
  Quote,
  Sigma,
  Table,
  Table2,
  Trash2,
} from "lucide-react";
import { NotmeButton, notmeToast } from "@/components/ui";
import type { DatabaseViewType } from "@/features/database/databaseEngine";
import { cn } from "@/lib/cn";
import { popoverVariants } from "@/lib/motion";

export type SlashGroup =
  | "DASAR"
  | "DAFTAR"
  | "TATA LETAK & KONTEN"
  | "MEDIA LOKAL"
  | "DATABASE & FORM"
  | "WARNA & SOROTAN"
  | "TANGGAL & WAKTU"
  | "AKSI BLOK";

export type SlashActionEvent =
  | { type: "create-subpage" }
  | { type: "open-database"; view: DatabaseViewType }
  | { type: "open-templates" };

export interface SlashRunContext {
  pageTitle?: string;
  onAction?: (action: SlashActionEvent) => void;
}

export interface SlashCommandItem {
  id: string;
  group: SlashGroup;
  label: string;
  description: string;
  keywords: string[];
  icon: ReactNode;
  run: (editor: Editor, range: { from: number; to: number }, ctx?: SlashRunContext) => void;
}

function formatOffsetDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function formatCurrentTime(): string {
  const d = new Date();
  return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function moveSelectedBlock(editor: Editor, range: { from: number; to: number }, delta: -1 | 1) {
  editor.chain().focus().deleteRange(range).run();
  const { $from } = editor.state.selection;
  if ($from.depth < 1) return;
  const idx = $from.index(0);
  const json = editor.getJSON();
  if (!json.content) return;
  const next = idx + delta;
  if (next < 0 || next >= json.content.length) return;
  const updated = [...json.content];
  const [item] = updated.splice(idx, 1);
  updated.splice(next, 0, item);
  editor.commands.setContent({ ...json, content: updated }, true);
}

export const SLASH_COMMANDS: SlashCommandItem[] = [
  // DASAR
  {
    id: "text",
    group: "DASAR",
    label: "Text / Paragraf",
    description: "Mulai menulis teks biasa",
    keywords: ["text", "paragraph", "paragraf", "p"],
    icon: <Pilcrow className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) => editor.chain().focus().deleteRange(range).setParagraph().run(),
  },
  {
    id: "heading1",
    group: "DASAR",
    label: "Heading 1",
    description: "Judul bagian besar",
    keywords: ["h1", "heading", "judul"],
    icon: <Heading1 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).setHeading({ level: 1 }).run(),
  },
  {
    id: "heading2",
    group: "DASAR",
    label: "Heading 2",
    description: "Subjudul bagian sedang",
    keywords: ["h2", "heading", "subjudul"],
    icon: <Heading2 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).setHeading({ level: 2 }).run(),
  },
  {
    id: "heading3",
    group: "DASAR",
    label: "Heading 3",
    description: "Subjudul kecil",
    keywords: ["h3", "heading", "section"],
    icon: <Heading3 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).setHeading({ level: 3 }).run(),
  },
  {
    id: "heading4",
    group: "DASAR",
    label: "Heading 4",
    description: "Judul ringkas level 4",
    keywords: ["h4", "heading", "sub"],
    icon: <Heading4 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).setHeading({ level: 4 }).run(),
  },
  {
    id: "toggle-h1",
    group: "DASAR",
    label: "Toggle Heading 1",
    description: "Judul besar H1 yang dapat dilipat",
    keywords: ["toggle", "h1", "heading", "collapsible"],
    icon: <ChevronRight className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "toggle",
          attrs: { title: "Toggle Heading 1", open: true, level: 1 },
          content: [{ type: "paragraph", content: [{ type: "text", text: "Isi bagian H1..." }] }],
        })
        .run(),
  },
  {
    id: "toggle-h2",
    group: "DASAR",
    label: "Toggle Heading 2",
    description: "Subjudul H2 yang dapat dilipat",
    keywords: ["toggle", "h2", "heading", "collapsible"],
    icon: <ChevronRight className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "toggle",
          attrs: { title: "Toggle Heading 2", open: true, level: 2 },
          content: [{ type: "paragraph", content: [{ type: "text", text: "Isi bagian H2..." }] }],
        })
        .run(),
  },
  {
    id: "toggle-h3",
    group: "DASAR",
    label: "Toggle Heading 3",
    description: "Subjudul kecil H3 yang dapat dilipat",
    keywords: ["toggle", "h3", "heading", "collapsible"],
    icon: <ChevronRight className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "toggle",
          attrs: { title: "Toggle Heading 3", open: true, level: 3 },
          content: [{ type: "paragraph", content: [{ type: "text", text: "Isi bagian H3..." }] }],
        })
        .run(),
  },
  {
    id: "subpage",
    group: "DASAR",
    label: "Page (Sub-halaman Baru)",
    description: "Buat halaman anak & sisipkan tautannya",
    keywords: ["page", "subpage", "halaman", "child", "new"],
    icon: <FilePlus2 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range, ctx) => {
      editor.chain().focus().deleteRange(range).run();
      ctx?.onAction?.({ type: "create-subpage" });
    },
  },
  {
    id: "callout",
    group: "DASAR",
    label: "Callout",
    description: "Kotak sorotan info & catatan penting",
    keywords: ["callout", "tip", "info", "alert"],
    icon: <Lightbulb className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "callout",
          content: [{ type: "paragraph", content: [{ type: "text", text: "Tip: Tulis sorotan di sini." }] }],
        })
        .run(),
  },
  {
    id: "quote",
    group: "DASAR",
    label: "Quote",
    description: "Tangkap kutipan penting",
    keywords: ["quote", "kutipan", "blockquote"],
    icon: <Quote className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).toggleBlockquote().run(),
  },
  {
    id: "divider",
    group: "DASAR",
    label: "Divider",
    description: "Garis pemisah blok secara visual",
    keywords: ["divider", "hr", "line", "garis"],
    icon: <Minus className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
  },

  // DAFTAR
  {
    id: "todo",
    group: "DAFTAR",
    label: "To-do list",
    description: "Lacak tugas dengan checkbox",
    keywords: ["todo", "task", "check", "daftar", "checkbox"],
    icon: <CheckSquare className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).toggleTaskList().run(),
  },
  {
    id: "bullet-list",
    group: "DAFTAR",
    label: "Bulleted list",
    description: "Daftar poin berbutir sederhana",
    keywords: ["bullet", "list", "ul", "poin"],
    icon: <List className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).toggleBulletList().run(),
  },
  {
    id: "numbered-list",
    group: "DAFTAR",
    label: "Numbered list",
    description: "Daftar berurut dengan angka",
    keywords: ["numbered", "ordered", "ol", "angka"],
    icon: <ListOrdered className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).toggleOrderedList().run(),
  },
  {
    id: "toggle",
    group: "DAFTAR",
    label: "Toggle list",
    description: "Lipat atau buka konten tersembunyi",
    keywords: ["toggle", "collapse", "accordion"],
    icon: <ListCollapse className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "toggle",
          attrs: { title: "Toggle bagian", open: true, level: null },
          content: [{ type: "paragraph", content: [{ type: "text", text: "Konten tersembunyi..." }] }],
        })
        .run(),
  },

  // TATA LETAK & KONTEN
  {
    id: "toc",
    group: "TATA LETAK & KONTEN",
    label: "Table of contents",
    description: "Daftar isi otomatis sesuai Heading halaman",
    keywords: ["toc", "table of contents", "daftar isi", "outline"],
    icon: <ListTree className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).insertContent({ type: "tocBlock" }).run(),
  },
  {
    id: "action-button",
    group: "TATA LETAK & KONTEN",
    label: "Button (Tombol Aksi)",
    description: "Tombol klik untuk menambah to-do atau tanggal otomatis",
    keywords: ["button", "tombol", "action", "automation"],
    icon: <PlaySquare className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "actionButton",
          attrs: { label: "Tambah Tugas Baru", action: "add_todo", payload: "Tugas cepat" },
        })
        .run(),
  },
  {
    id: "columns-2",
    group: "TATA LETAK & KONTEN",
    label: "2 Columns",
    description: "Buat 2 kolom konten berdampingan",
    keywords: ["columns", "kolom", "2 columns", "layout"],
    icon: <Columns2 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "columnsBlock",
          attrs: { cols: 2, items: ["Kolom 1 — Catatan utama", "Kolom 2 — Ringkasan"] },
        })
        .run(),
  },
  {
    id: "columns-3",
    group: "TATA LETAK & KONTEN",
    label: "3 Columns",
    description: "Buat 3 kolom konten berdampingan",
    keywords: ["columns", "kolom", "3 columns", "layout"],
    icon: <Columns3 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "columnsBlock",
          attrs: { cols: 3, items: ["Kolom 1", "Kolom 2", "Kolom 3"] },
        })
        .run(),
  },
  {
    id: "columns-4",
    group: "TATA LETAK & KONTEN",
    label: "4 Columns",
    description: "Buat 4 kolom konten grid",
    keywords: ["columns", "kolom", "4 columns", "layout"],
    icon: <Columns4 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "columnsBlock",
          attrs: { cols: 4, items: ["Kolom 1", "Kolom 2", "Kolom 3", "Kolom 4"] },
        })
        .run(),
  },
  {
    id: "table",
    group: "TATA LETAK & KONTEN",
    label: "Table",
    description: "Tambahkan tabel sederhana 3x3",
    keywords: ["table", "tabel", "grid"],
    icon: <Table2 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).run();
      const inserted = editor
        .chain()
        .focus()
        .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
        .run();
      if (!inserted) {
        const end = editor.state.doc.content.size;
        editor
          .chain()
          .focus()
          .setTextSelection(end)
          .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
          .run();
      }
    },
  },
  {
    id: "code",
    group: "TATA LETAK & KONTEN",
    label: "Code block",
    description: "Cuplikan kode dengan syntax highlight",
    keywords: ["code", "rust", "ts", "kode"],
    icon: <Code2 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "codeBlock",
          attrs: { language: "rust" },
          content: [{ type: "text", text: '#[tauri::command]\nasync fn search(q: String) -> Vec<Hit> { fts5(q) }' }],
        })
        .run(),
  },
  {
    id: "math",
    group: "TATA LETAK & KONTEN",
    label: "Block Equation (Math LaTeX)",
    description: "Tulis rumus matematika blok dengan KaTeX",
    keywords: ["math", "latex", "katex", "rumus", "equation", "formula"],
    icon: <Sigma className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "mathBlock",
          attrs: { formula: "\\text{Skor} = \\sum_i w_i \\cdot x_i" },
        })
        .run(),
  },
  {
    id: "inline-math",
    group: "TATA LETAK & KONTEN",
    label: "Inline Equation",
    description: "Sisipkan rumus cepat E = mc^2",
    keywords: ["inline equation", "math", "formula", "rumus"],
    icon: <Sigma className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "mathBlock",
          attrs: { formula: "E = mc^2" },
        })
        .run(),
  },
  {
    id: "mermaid",
    group: "TATA LETAK & KONTEN",
    label: "Mermaid Diagram",
    description: "Diagram alur, sekuens & arsitektur",
    keywords: ["mermaid", "diagram", "flowchart"],
    icon: <GitBranch className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "mermaidBlock",
          attrs: { chart: "flowchart LR\n  Ide --> Prototype --> Beta --> Rilis" },
        })
        .run(),
  },
  {
    id: "bookmark",
    group: "TATA LETAK & KONTEN",
    label: "Bookmark Card",
    description: "Kartu referensi tautan & catatan",
    keywords: ["bookmark", "link", "referensi", "card"],
    icon: <Bookmark className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "bookmarkBlock",
          attrs: {
            title: "Dokumentasi Referensi",
            url: "https://notme.local/docs",
            caption: "Kartu bookmark offline.",
          },
        })
        .run(),
  },
  {
    id: "synced",
    group: "TATA LETAK & KONTEN",
    label: "Synced Block",
    description: "Blok teks tersinkronisasi lintas halaman",
    keywords: ["synced", "sync", "blok"],
    icon: <Layers className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "embedBlock",
          attrs: { mode: "synced", label: "Synced Block" },
        })
        .run(),
  },
  {
    id: "linked-doc",
    group: "TATA LETAK & KONTEN",
    label: "Link to page [[...]]",
    description: "Hubungkan catatan (bi-directional link)",
    keywords: ["link", "wikilink", "doc", "halaman", "backlink"],
    icon: <Link2 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).insertContent("[[").run(),
  },
  {
    id: "breadcrumb",
    group: "TATA LETAK & KONTEN",
    label: "Breadcrumbs",
    description: "Sisipkan jalur lokasi halaman saat ini",
    keywords: ["breadcrumbs", "path", "lokasi", "navigation"],
    icon: <Navigation className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range, ctx) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent(`Workspace / ${ctx?.pageTitle ?? "Halaman"} `)
        .run(),
  },

  // MEDIA LOKAL (NO EMBEDS!)
  {
    id: "image",
    group: "MEDIA LOKAL",
    label: "Image (Gambar Lokal)",
    description: "Unggah atau pilih gambar dari perangkat",
    keywords: ["image", "gambar", "foto", "picture"],
    icon: <ImageIcon className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "embedBlock",
          attrs: { mode: "image", url: "", label: "Pilih gambar lokal" },
        })
        .run(),
  },
  {
    id: "video",
    group: "MEDIA LOKAL",
    label: "Video (Lokal)",
    description: "Sisipkan dan putar video offline dari perangkat",
    keywords: ["video", "mp4", "webm", "movie", "rekaman"],
    icon: <FileVideo className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "embedBlock",
          attrs: { mode: "video", url: "", label: "Pilih video lokal" },
        })
        .run(),
  },
  {
    id: "audio",
    group: "MEDIA LOKAL",
    label: "Audio (Lokal)",
    description: "Sisipkan rekaman atau file musik lokal",
    keywords: ["audio", "mp3", "wav", "suara", "musik"],
    icon: <FileAudio className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "embedBlock",
          attrs: { mode: "audio", url: "", label: "Pilih audio lokal" },
        })
        .run(),
  },
  {
    id: "attachment",
    group: "MEDIA LOKAL",
    label: "File / Attachment Lokal",
    description: "Lampirkan berkas apa saja secara luring",
    keywords: ["attachment", "file", "lampiran", "dokumen"],
    icon: <Paperclip className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "embedBlock",
          attrs: { mode: "attachment", label: "Belum ada file dipilih" },
        })
        .run(),
  },

  // DATABASE & FORM (Notion Database Views)
  {
    id: "db-table",
    group: "DATABASE & FORM",
    label: "Table view (Database)",
    description: "Tambahkan database dengan tampilan tabel",
    keywords: ["database", "table view", "spreadsheet", "baris"],
    icon: <Table className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range, ctx) => {
      editor.chain().focus().deleteRange(range).run();
      ctx?.onAction?.({ type: "open-database", view: "table" });
    },
  },
  {
    id: "db-board",
    group: "DATABASE & FORM",
    label: "Board view (Kanban)",
    description: "Tambahkan database Kanban berdasarkan status",
    keywords: ["board", "kanban", "status", "kolom"],
    icon: <Kanban className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range, ctx) => {
      editor.chain().focus().deleteRange(range).run();
      ctx?.onAction?.({ type: "open-database", view: "board" });
    },
  },
  {
    id: "db-list",
    group: "DATABASE & FORM",
    label: "List view",
    description: "Tampilan daftar ringkas untuk database",
    keywords: ["list view", "database list", "ringkas"],
    icon: <FileText className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range, ctx) => {
      editor.chain().focus().deleteRange(range).run();
      ctx?.onAction?.({ type: "open-database", view: "list" });
    },
  },
  {
    id: "db-form",
    group: "DATABASE & FORM",
    label: "Form (Formulir Database)",
    description: "Kumpulkan jawaban & skala penilaian langsung ke database",
    keywords: ["form", "formulir", "survey", "scale", "skala"],
    icon: <Database className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range, ctx) => {
      editor.chain().focus().deleteRange(range).run();
      ctx?.onAction?.({ type: "open-database", view: "form" });
    },
  },
  {
    id: "db-timeline",
    group: "DATABASE & FORM",
    label: "Timeline view",
    description: "Tampilan jadwal & progres lini masa",
    keywords: ["timeline", "gantt", "jadwal"],
    icon: <GanttChart className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range, ctx) => {
      editor.chain().focus().deleteRange(range).run();
      ctx?.onAction?.({ type: "open-database", view: "timeline" });
    },
  },
  {
    id: "db-calendar",
    group: "DATABASE & FORM",
    label: "Calendar view",
    description: "Tampilan kalender bulanan",
    keywords: ["calendar", "kalender", "tanggal"],
    icon: <Calendar className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range, ctx) => {
      editor.chain().focus().deleteRange(range).run();
      ctx?.onAction?.({ type: "open-database", view: "calendar" });
    },
  },
  {
    id: "db-gallery",
    group: "DATABASE & FORM",
    label: "Gallery view",
    description: "Kartu galeri visual untuk database",
    keywords: ["gallery", "galeri", "cards"],
    icon: <LayoutGrid className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range, ctx) => {
      editor.chain().focus().deleteRange(range).run();
      ctx?.onAction?.({ type: "open-database", view: "gallery" });
    },
  },
  {
    id: "db-chart",
    group: "DATABASE & FORM",
    label: "Chart view",
    description: "Grafik analitik properti database",
    keywords: ["chart", "grafik", "statistik"],
    icon: <BarChart2 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range, ctx) => {
      editor.chain().focus().deleteRange(range).run();
      ctx?.onAction?.({ type: "open-database", view: "chart" });
    },
  },
  {
    id: "open-templates",
    group: "DATABASE & FORM",
    label: "Templates",
    description: "Terapkan template halaman siap pakai",
    keywords: ["template", "templat", "galeri"],
    icon: <LayoutTemplate className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range, ctx) => {
      editor.chain().focus().deleteRange(range).run();
      ctx?.onAction?.({ type: "open-templates" });
    },
  },

  // WARNA & SOROTAN
  {
    id: "color-red",
    group: "WARNA & SOROTAN",
    label: "Red text",
    description: "Ubah warna teks menjadi merah",
    keywords: ["red", "merah", "color", "warna"],
    icon: <Palette className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).setTextColor("#DC2626").run(),
  },
  {
    id: "color-blue",
    group: "WARNA & SOROTAN",
    label: "Blue text",
    description: "Ubah warna teks menjadi biru",
    keywords: ["blue", "biru", "color", "warna"],
    icon: <Palette className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).setTextColor("#2563EB").run(),
  },
  {
    id: "color-green",
    group: "WARNA & SOROTAN",
    label: "Green text",
    description: "Ubah warna teks menjadi hijau",
    keywords: ["green", "hijau", "color", "warna"],
    icon: <Palette className="h-4 w-4 text-[#16A34A]" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).setTextColor("#16A34A").run(),
  },
  {
    id: "color-orange",
    group: "WARNA & SOROTAN",
    label: "Orange text",
    description: "Ubah warna teks menjadi oranye",
    keywords: ["orange", "oranye", "color", "warna"],
    icon: <Palette className="h-4 w-4 text-[#D97706]" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).setTextColor("#D97706").run(),
  },
  {
    id: "bg-yellow",
    group: "WARNA & SOROTAN",
    label: "Yellow background",
    description: "Sorotan latar belakang kuning",
    keywords: ["yellow", "kuning", "highlight", "background"],
    icon: <Highlighter className="h-4 w-4 text-[#CA8A04]" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .setHighlightColor("rgba(250, 204, 21, 0.35)")
        .run(),
  },
  {
    id: "bg-blue",
    group: "WARNA & SOROTAN",
    label: "Blue background",
    description: "Sorotan latar belakang biru",
    keywords: ["blue background", "biru", "highlight"],
    icon: <Highlighter className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />,
    run: (editor, range) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .setHighlightColor("rgba(96, 165, 250, 0.25)")
        .run(),
  },
  {
    id: "color-clear",
    group: "WARNA & SOROTAN",
    label: "Default color",
    description: "Kembalikan warna teks & sorotan bawaan",
    keywords: ["default", "clear", "reset", "color"],
    icon: <Palette className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).clearTextColors().run(),
  },

  // TANGGAL & WAKTU
  {
    id: "today",
    group: "TANGGAL & WAKTU",
    label: "Today (Hari Ini)",
    description: `Sisipkan tanggal ${formatOffsetDate(0)}`,
    keywords: ["today", "hari ini", "date", "tanggal"],
    icon: <Calendar className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).insertContent(`${formatOffsetDate(0)} `).run(),
  },
  {
    id: "tomorrow",
    group: "TANGGAL & WAKTU",
    label: "Tomorrow (Besok)",
    description: `Sisipkan tanggal ${formatOffsetDate(1)}`,
    keywords: ["tomorrow", "besok", "date", "tanggal"],
    icon: <CalendarPlus className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).insertContent(`${formatOffsetDate(1)} `).run(),
  },
  {
    id: "yesterday",
    group: "TANGGAL & WAKTU",
    label: "Yesterday (Kemarin)",
    description: `Sisipkan tanggal ${formatOffsetDate(-1)}`,
    keywords: ["yesterday", "kemarin", "date", "tanggal"],
    icon: <Calendar className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).insertContent(`${formatOffsetDate(-1)} `).run(),
  },
  {
    id: "now",
    group: "TANGGAL & WAKTU",
    label: "Now (Waktu Sekarang)",
    description: `Sisipkan jam ${formatCurrentTime()}`,
    keywords: ["now", "time", "waktu", "jam"],
    icon: <Clock className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) =>
      editor.chain().focus().deleteRange(range).insertContent(`${formatCurrentTime()} `).run(),
  },

  // AKSI BLOK
  {
    id: "duplicate-block",
    group: "AKSI BLOK",
    label: "Duplicate Block",
    description: "Gandakan blok saat ini",
    keywords: ["duplicate", "ganda", "clone"],
    icon: <CopyPlus className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).run();
      const { $from } = editor.state.selection;
      if ($from.depth < 1) return;
      const idx = $from.index(0);
      const json = editor.getJSON();
      if (!json.content || !json.content[idx]) return;
      const next = [...json.content];
      next.splice(idx + 1, 0, JSON.parse(JSON.stringify(json.content[idx])));
      editor.commands.setContent({ ...json, content: next }, true);
    },
  },
  {
    id: "move-up",
    group: "AKSI BLOK",
    label: "Move Up",
    description: "Geser blok ke atas",
    keywords: ["move", "up", "geser", "atas"],
    icon: <ArrowUp className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) => moveSelectedBlock(editor, range, -1),
  },
  {
    id: "move-down",
    group: "AKSI BLOK",
    label: "Move Down",
    description: "Geser blok ke bawah",
    keywords: ["move", "down", "geser", "bawah"],
    icon: <ArrowDown className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) => moveSelectedBlock(editor, range, 1),
  },
  {
    id: "copy-block",
    group: "AKSI BLOK",
    label: "Copy Line",
    description: "Salin isi blok ke clipboard",
    keywords: ["copy", "salin"],
    icon: <Copy className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).run();
      const { $from } = editor.state.selection;
      const text = $from.parent.textContent;
      void navigator.clipboard?.writeText(text);
      notmeToast.success({ title: "Teks blok disalin" });
    },
  },
  {
    id: "delete-block",
    group: "AKSI BLOK",
    label: "Delete Block",
    description: "Hapus blok saat ini",
    keywords: ["delete", "hapus", "remove"],
    icon: <Trash2 className="h-4 w-4" aria-hidden="true" />,
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).run();
      const { $from } = editor.state.selection;
      if ($from.depth < 1) return;
      const from = $from.before(1);
      const to = $from.after(1);
      editor.chain().focus().deleteRange({ from, to }).run();
    },
  },
];

function scoreSlashItem(item: SlashCommandItem, q: string): number {
  const lbl = item.label.toLowerCase();
  if (lbl === q) return 4;
  if (item.keywords.some((k) => k === q)) return 3;
  if (lbl.startsWith(q)) return 2;
  if (item.keywords.some((k) => k.startsWith(q))) return 1;
  return 0;
}

export function filterSlashCommands(query: string): SlashCommandItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return SLASH_COMMANDS;
  return SLASH_COMMANDS.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.group.toLowerCase().includes(q) ||
      item.keywords.some((k) => k.includes(q))
  ).sort((a, b) => scoreSlashItem(b, q) - scoreSlashItem(a, q));
}

interface SlashCommandMenuProps {
  open: boolean;
  position: { top: number; left: number };
  items: SlashCommandItem[];
  selectedIndex: number;
  onSelect: (item: SlashCommandItem) => void;
}

const GROUP_ORDER: SlashGroup[] = [
  "DASAR",
  "DAFTAR",
  "TATA LETAK & KONTEN",
  "MEDIA LOKAL",
  "DATABASE & FORM",
  "WARNA & SOROTAN",
  "TANGGAL & WAKTU",
  "AKSI BLOK",
];

export function SlashCommandMenu({
  open,
  position,
  items,
  selectedIndex,
  onSelect,
}: SlashCommandMenuProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (open) {
      activeRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [open, selectedIndex]);

  const maxH = 420;
  const clampedTop =
    typeof window !== "undefined" && position.top + maxH > window.innerHeight - 16
      ? Math.max(16, window.innerHeight - maxH - 20)
      : position.top;
  const clampedLeft =
    typeof window !== "undefined" && position.left + 330 > window.innerWidth - 16
      ? Math.max(16, window.innerWidth - 340)
      : position.left;

  const isFiltered = items.length < SLASH_COMMANDS.length;
  const grouped = isFiltered
    ? [
        {
          groupName: "HASIL TERATAS" as const,
          entries: items.map((item, globalIdx) => ({ item, globalIdx })),
        },
      ]
    : GROUP_ORDER.map((groupName) => ({
        groupName,
        entries: items
          .map((item, globalIdx) => ({ item, globalIdx }))
          .filter((entry) => entry.item.group === groupName),
      })).filter((g) => g.entries.length > 0);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-testid="slash-command-menu"
          variants={popoverVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          style={{ top: clampedTop, left: clampedLeft }}
          className="fixed z-[45] w-[320px] overflow-hidden rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-1.5 shadow-[var(--notme-shadow-md)]"
        >
          <div className="max-h-[372px] overflow-y-auto pr-0.5">
            {items.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[var(--notme-text-muted)]">
                Blok tidak ditemukan
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                {grouped.map(({ groupName, entries }) => (
                  <div key={groupName}>
                    <div className="px-2.5 pb-1 pt-2 text-[10px] font-semibold tracking-[0.07em] text-[var(--notme-text-muted)]">
                      {groupName}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      {entries.map(({ item, globalIdx }) => {
                        const active = globalIdx === selectedIndex;
                        return (
                          <NotmeButton
                            key={item.id}
                            ref={active ? activeRef : undefined}
                            data-testid={`slash-item-${item.id}`}
                            variant={active ? "subtle" : "ghost"}
                            className={cn(
                              "h-auto w-full flex-col items-start justify-start gap-0.5 px-2.5 py-2 text-left transition-colors",
                              active &&
                                "bg-[var(--notme-accent-soft)] text-[var(--notme-accent-text)]"
                            )}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              onSelect(item);
                            }}
                          >
                            <span className="flex items-center gap-2 text-[13px] font-medium">
                              {item.icon}
                              {item.label}
                            </span>
                            <span className="pl-6 text-[11px] font-normal text-[var(--notme-text-muted)]">
                              {item.description}
                            </span>
                          </NotmeButton>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="mt-1 flex items-center justify-between border-t border-[var(--notme-border)] px-2.5 pt-1.5 text-[10px] text-[var(--notme-text-muted)]">
            <span>{items.length} perintah tersedia</span>
            <span>↑↓ pilih · Enter sisipkan</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
