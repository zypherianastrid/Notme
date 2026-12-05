import type { JSONContent } from "@tiptap/react";
import { tauriApi } from "./tauri-api";

export interface NotmeTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  content: JSONContent;
  plainText: string;
  isCustom?: boolean;
}

const CUSTOM_TEMPLATES_KEY = "notme_custom_templates_v1";

export const BUILTIN_TEMPLATES: NotmeTemplate[] = [
  {
    id: "tpl-meeting-notes",
    name: "Notulen Rapat",
    category: "Kolaborasi",
    description: "Agenda rapat, peserta, poin diskusi, dan action items siap centang.",
    icon: "📝",
    plainText: "Agenda Rapat\nPeserta:\nKeputusan Utama:\nTindak Lanjut:",
    content: {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Agenda Rapat" }] },
        { type: "paragraph", content: [{ type: "text", text: "Tujuan dan konteks rapat hari ini." }] },
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Tindak Lanjut" }] },
        {
          type: "taskList",
          content: [
            {
              type: "taskItem",
              attrs: { checked: false },
              content: [{ type: "paragraph", content: [{ type: "text", text: "Catat hasil keputusan utama" }] }],
            },
            {
              type: "taskItem",
              attrs: { checked: false },
              content: [{ type: "paragraph", content: [{ type: "text", text: "Bagikan ringkasan ke tim" }] }],
            },
          ],
        },
      ],
    },
  },
  {
    id: "tpl-project-spec",
    name: "Spesifikasi Produk",
    category: "Produk",
    description: "Ringkasan masalah, solusi arsitektur, metrik sukses, dan risiko.",
    icon: "🚀",
    plainText: "Ringkasan Masalah\nTujuan & Metrik\nArsitektur Solusi",
    content: {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Ringkasan Masalah" }] },
        { type: "paragraph", content: [{ type: "text", text: "Jelaskan masalah inti pengguna dan urgensi penyelesaiannya." }] },
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Solusi & Arsitektur" }] },
        { type: "paragraph", content: [{ type: "text", text: "Rancangan teknis local-first, alur data, dan target performa." }] },
      ],
    },
  },
  {
    id: "tpl-weekly-review",
    name: "Tinjauan Mingguan",
    category: "Produktivitas",
    description: "Refleksi pencapaian minggu ini, pelajaran penting, dan prioritas berikutnya.",
    icon: "🎯",
    plainText: "Pencapaian Utama\nKendala & Pelajaran\nFokus Minggu Depan",
    content: {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Pencapaian Utama" }] },
        { type: "paragraph", content: [{ type: "text", text: "Tuliskan 3 hasil terbaik minggu ini." }] },
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Fokus Minggu Depan" }] },
        {
          type: "taskList",
          content: [
            {
              type: "taskItem",
              attrs: { checked: false },
              content: [{ type: "paragraph", content: [{ type: "text", text: "Prioritas utama #1" }] }],
            },
          ],
        },
      ],
    },
  },
  {
    id: "tpl-research-note",
    name: "Catatan Riset & Literatur",
    category: "Pengetahuan",
    description: "Hipotesis, temuan utama, kutipan referensi, dan tautan konsep terkait.",
    icon: "💡",
    plainText: "Pertanyaan Riset\nRingkasan Temuan\nReferensi & Tautan",
    content: {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Pertanyaan Riset" }] },
        { type: "paragraph", content: [{ type: "text", text: "Pertanyaan utama atau hipotesis yang sedang diuji." }] },
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Ringkasan Temuan" }] },
        { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "Kutipan atau wawasan kunci dari sumber." }] }] },
      ],
    },
  },
];

export function loadAllTemplates(): NotmeTemplate[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    if (!raw) return BUILTIN_TEMPLATES;
    const custom = JSON.parse(raw) as NotmeTemplate[];
    if (!Array.isArray(custom)) return BUILTIN_TEMPLATES;
    return [...custom, ...BUILTIN_TEMPLATES];
  } catch {
    return BUILTIN_TEMPLATES;
  }
}

export async function loadAllTemplatesFromKv(): Promise<NotmeTemplate[]> {
  try {
    const raw = await tauriApi.getKv("global", "custom_templates");
    if (raw) {
      localStorage.setItem(CUSTOM_TEMPLATES_KEY, raw);
      const custom = JSON.parse(raw) as NotmeTemplate[];
      if (Array.isArray(custom)) return [...custom, ...BUILTIN_TEMPLATES];
    }
  } catch {
    // fallback to localStorage
  }
  return loadAllTemplates();
}

export function saveCustomTemplate(template: Omit<NotmeTemplate, "id" | "isCustom">): NotmeTemplate {
  const created: NotmeTemplate = {
    ...template,
    id: `tpl-custom-${crypto.randomUUID()}`,
    isCustom: true,
  };
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    const existing = raw ? (JSON.parse(raw) as NotmeTemplate[]) : [];
    const next = [created, ...(Array.isArray(existing) ? existing : [])].slice(0, 50);
    const serialized = JSON.stringify(next);
    localStorage.setItem(CUSTOM_TEMPLATES_KEY, serialized);
    void tauriApi.setKv("global", "custom_templates", serialized);
  } catch {
    // ignore storage quota failure silently
  }
  return created;
}

export function buildJournalTemplate(dateStr: string): { contentJson: string; plainText: string } {
  const doc: JSONContent = {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: `Fokus Harian — ${dateStr}` }] },
      {
        type: "taskList",
        content: [
          {
            type: "taskItem",
            attrs: { checked: false },
            content: [{ type: "paragraph", content: [{ type: "text", text: "Target utama hari ini" }] }],
          },
        ],
      },
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Catatan & Refleksi" }] },
      { type: "paragraph", content: [{ type: "text", text: "Tulis pemikiran, log progres, atau tautan [[Halaman]]." }] },
    ],
  };
  return {
    contentJson: JSON.stringify(doc),
    plainText: `Fokus Harian — ${dateStr}\nTarget utama hari ini\nCatatan & Refleksi`,
  };
}
