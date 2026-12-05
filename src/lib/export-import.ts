import type { JSONContent } from "@tiptap/react";
import {
  isSafeHttpUrl,
  isSafeMediaUrl,
  isTauriRuntime,
  type DatabaseDef,
  type DatabaseRow,
  type Page,
  type PageKind,
  type PageLink,
  type Snapshot,
  type Tag,
  type Workspace,
} from "./tauri-api";

function parseDoc(contentJson: string, fallbackPlainText: string): JSONContent {
  if (contentJson && contentJson !== "{}") {
    try {
      const parsed = JSON.parse(contentJson) as JSONContent;
      if (parsed && parsed.type === "doc") return parsed;
    } catch {
      // ignore parse failure and fall back to plain text
    }
  }
  return {
    type: "doc",
    content: fallbackPlainText
      ? fallbackPlainText.split("\n").map((line) => ({
          type: "paragraph",
          content: line ? [{ type: "text", text: line }] : [],
        }))
      : [],
  };
}

function serializeInline(nodes?: JSONContent[]): string {
  if (!nodes) return "";
  return nodes
    .map((n) => {
      if (n.type === "text") {
        let out = n.text ?? "";
        const marks = n.marks ?? [];
        if (marks.some((m) => m.type === "code")) out = `\`${out}\``;
        if (marks.some((m) => m.type === "bold")) out = `**${out}**`;
        if (marks.some((m) => m.type === "italic")) out = `*${out}*`;
        if (marks.some((m) => m.type === "strike")) out = `~~${out}~~`;
        return out;
      }
      if (n.type === "wikiLink") {
        return `[[${String(n.attrs?.title ?? "")}]]`;
      }
      if (n.type === "hardBreak") return "  \n";
      return serializeInline(n.content);
    })
    .join("");
}

function serializeMarkdownBlocks(
  blocks: JSONContent[],
  includeAttachments: boolean
): string[] {
  const lines: string[] = [];

  for (const node of blocks) {
    switch (node.type) {
      case "heading": {
        const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
        lines.push(`${"#".repeat(level)} ${serializeInline(node.content)}`);
        break;
      }
      case "paragraph":
        lines.push(serializeInline(node.content));
        break;
      case "bulletList":
        for (const item of node.content ?? []) {
          const inner = serializeMarkdownBlocks(item.content ?? [], includeAttachments).join(" ");
          lines.push(`- ${inner}`);
        }
        break;
      case "orderedList":
        (node.content ?? []).forEach((item, idx) => {
          const inner = serializeMarkdownBlocks(item.content ?? [], includeAttachments).join(" ");
          lines.push(`${idx + 1}. ${inner}`);
        });
        break;
      case "taskList":
        for (const item of node.content ?? []) {
          const checked = item.attrs?.checked ? "x" : " ";
          const inner = serializeMarkdownBlocks(item.content ?? [], includeAttachments).join(" ");
          lines.push(`- [${checked}] ${inner}`);
        }
        break;
      case "blockquote": {
        const inner = serializeMarkdownBlocks(node.content ?? [], includeAttachments).join("\n> ");
        lines.push(`> ${inner}`);
        break;
      }
      case "callout": {
        const inner = serializeMarkdownBlocks(node.content ?? [], includeAttachments).join(" ");
        lines.push(`> **Catatan:** ${inner}`);
        break;
      }
      case "toggle": {
        const title = String(node.attrs?.title ?? "Toggle");
        const inner = serializeMarkdownBlocks(node.content ?? [], includeAttachments).join("\n\n");
        lines.push(inner ? `**▸ ${title}**\n\n${inner}` : `**▸ ${title}**`);
        break;
      }
      case "columnsBlock": {
        const cols = Math.max(2, Number(node.attrs?.cols ?? 2));
        const titles = Array.isArray(node.attrs?.titles) ? node.attrs.titles : [];
        const items = Array.isArray(node.attrs?.items) ? node.attrs.items : [];
        for (let i = 0; i < cols; i++) {
          const colTitle = String(titles[i] ?? `Kolom ${i + 1}`);
          const colBody = String(items[i] ?? "");
          lines.push(`### ${colTitle}\n\n${colBody}`);
        }
        break;
      }
      case "table": {
        const rows = node.content ?? [];
        if (rows.length === 0) break;
        const formattedRows = rows.map((tr) =>
          (tr.content ?? []).map((cell) =>
            serializeMarkdownBlocks(cell.content ?? [], includeAttachments)
              .join(" ")
              .replace(/\|/g, "\\|")
              .trim()
          )
        );
        const colCount = Math.max(...formattedRows.map((r) => r.length), 1);
        const normalizeRow = (cells: string[]) =>
          `| ${Array.from({ length: colCount }, (_, i) => cells[i] ?? "").join(" | ")} |`;
        lines.push(normalizeRow(formattedRows[0] ?? []));
        lines.push(`| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`);
        for (const bodyRow of formattedRows.slice(1)) {
          lines.push(normalizeRow(bodyRow));
        }
        break;
      }
      case "codeBlock": {
        if (!includeAttachments) break;
        const lang = String(node.attrs?.language ?? "");
        const code = node.content?.map((c) => c.text ?? "").join("") ?? "";
        lines.push(`\`\`\`${lang}\n${code}\n\`\`\``);
        break;
      }
      case "mathBlock": {
        const formula = String(node.attrs?.formula ?? node.attrs?.latex ?? "");
        lines.push(`$$\n${formula}\n$$`);
        break;
      }
      case "mermaidBlock": {
        const chart = String(node.attrs?.chart ?? node.attrs?.code ?? "");
        lines.push(`\`\`\`mermaid\n${chart}\n\`\`\``);
        break;
      }
      case "bookmarkBlock": {
        const title = String(node.attrs?.title ?? "Bookmark");
        const url = String(node.attrs?.url ?? "");
        const caption = String(node.attrs?.caption ?? "");
        lines.push(
          url
            ? `- [${title}](${url})${caption ? ` — ${caption}` : ""}`
            : `- **${title}**${caption ? ` — ${caption}` : ""}`
        );
        break;
      }
      case "embedBlock": {
        const mode = String(node.attrs?.mode ?? "attachment");
        const label = String(node.attrs?.label ?? "");
        const url = String(node.attrs?.url ?? "");
        if (mode === "synced") {
          lines.push(`> ${label}`);
        } else if (includeAttachments) {
          lines.push(url ? `[${label || mode}](${url})` : `[${label || mode}]`);
        }
        break;
      }
      case "tocBlock":
        lines.push("_Daftar Isi_");
        break;
      case "actionButton":
        lines.push(`_[Aksi: ${String(node.attrs?.label ?? "Tombol")}]_`);
        break;
      case "horizontalRule":
        lines.push("---");
        break;
      default:
        lines.push(serializeInline(node.content));
        break;
    }
  }

  return lines;
}

export function tiptapDocToMarkdown(
  contentJson: string,
  fallbackPlainText: string,
  options: { includeAttachments?: boolean } = {}
): string {
  const doc = parseDoc(contentJson, fallbackPlainText);
  const includeAttachments = options.includeAttachments ?? true;
  const lines = serializeMarkdownBlocks(doc.content ?? [], includeAttachments);
  return lines.filter((l) => l.length > 0).join("\n\n").trim();
}

export function stripAttachmentsFromDocJson(contentJson: string): string {
  try {
    const parsed = JSON.parse(contentJson) as JSONContent;
    if (!parsed || !Array.isArray(parsed.content)) return contentJson;
    const filterNodes = (nodes: JSONContent[]): JSONContent[] =>
      nodes
        .filter((n) => n.type !== "codeBlock" && !(n.type === "embedBlock" && n.attrs?.mode !== "synced"))
        .map((n) => (Array.isArray(n.content) ? { ...n, content: filterNodes(n.content) } : n));
    return JSON.stringify({ ...parsed, content: filterNodes(parsed.content) });
  } catch {
    return contentJson;
  }
}

export function pageToMarkdown(
  page: Page,
  options: {
    subPages?: Page[];
    snapshots?: Snapshot[];
    includeSubPages?: boolean;
    includeHistory?: boolean;
    includeAttachments?: boolean;
  } = {}
): string {
  const mdOpts = { includeAttachments: options.includeAttachments ?? true };
  const parts: string[] = [
    `# ${page.title}`,
    tiptapDocToMarkdown(page.contentJson, page.plainText, mdOpts),
  ];

  if (options.includeSubPages && options.subPages && options.subPages.length > 0) {
    parts.push("---");
    for (const sub of options.subPages) {
      parts.push(`## ${sub.title}`);
      parts.push(tiptapDocToMarkdown(sub.contentJson, sub.plainText, mdOpts));
    }
  }

  if (options.includeHistory && options.snapshots && options.snapshots.length > 0) {
    parts.push("---\n## Riwayat Versi");
    for (const snap of options.snapshots) {
      parts.push(`- **${snap.createdAt}** (${snap.summary}): ${snap.plainText.slice(0, 120)}`);
    }
  }

  return parts.filter(Boolean).join("\n\n") + "\n";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function serializeInlineHtml(nodes?: JSONContent[]): string {
  if (!nodes) return "";
  return nodes
    .map((n) => {
      if (n.type === "text") {
        let out = escapeHtml(n.text ?? "");
        const marks = n.marks ?? [];
        if (marks.some((m) => m.type === "code")) out = `<code>${out}</code>`;
        if (marks.some((m) => m.type === "bold")) out = `<strong>${out}</strong>`;
        if (marks.some((m) => m.type === "italic")) out = `<em>${out}</em>`;
        if (marks.some((m) => m.type === "strike")) out = `<s>${out}</s>`;
        return out;
      }
      if (n.type === "wikiLink") {
        return `<span class="wikilink">[[${escapeHtml(String(n.attrs?.title ?? ""))}]]</span>`;
      }
      if (n.type === "hardBreak") return "<br />";
      return serializeInlineHtml(n.content);
    })
    .join("");
}

function tiptapNodesToHtml(nodes: JSONContent[], includeAttachments: boolean): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case "heading": {
          const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
          return `<h${level}>${serializeInlineHtml(node.content)}</h${level}>`;
        }
        case "paragraph": {
          const inner = serializeInlineHtml(node.content);
          return inner ? `<p>${inner}</p>` : "";
        }
        case "bulletList":
          return `<ul>${(node.content ?? [])
            .map((li) => `<li>${tiptapNodesToHtml(li.content ?? [], includeAttachments)}</li>`)
            .join("")}</ul>`;
        case "orderedList":
          return `<ol>${(node.content ?? [])
            .map((li) => `<li>${tiptapNodesToHtml(li.content ?? [], includeAttachments)}</li>`)
            .join("")}</ol>`;
        case "taskList":
          return `<ul class="task-list">${(node.content ?? [])
            .map((li) => {
              const checked = li.attrs?.checked ? "☑" : "☐";
              return `<li><span>${checked}</span> ${tiptapNodesToHtml(li.content ?? [], includeAttachments)}</li>`;
            })
            .join("")}</ul>`;
        case "blockquote":
          return `<blockquote>${tiptapNodesToHtml(node.content ?? [], includeAttachments)}</blockquote>`;
        case "callout":
          return `<aside class="callout">${tiptapNodesToHtml(node.content ?? [], includeAttachments)}</aside>`;
        case "toggle": {
          const title = escapeHtml(String(node.attrs?.title ?? "Toggle"));
          return `<details open><summary>${title}</summary>${tiptapNodesToHtml(
            node.content ?? [],
            includeAttachments
          )}</details>`;
        }
        case "columnsBlock": {
          const cols = Math.max(2, Number(node.attrs?.cols ?? 2));
          const titles = Array.isArray(node.attrs?.titles) ? node.attrs.titles : [];
          const items = Array.isArray(node.attrs?.items) ? node.attrs.items : [];
          const colHtml = Array.from({ length: cols }, (_, i) => {
            const t = escapeHtml(String(titles[i] ?? `Kolom ${i + 1}`));
            const b = escapeHtml(String(items[i] ?? "")).replace(/\n/g, "<br />");
            return `<div class="col"><h4>${t}</h4><p>${b}</p></div>`;
          }).join("");
          return `<div class="columns" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${colHtml}</div>`;
        }
        case "table": {
          const rows = (node.content ?? [])
            .map((tr) => {
              const cells = (tr.content ?? [])
                .map((cell) => {
                  const tag = cell.type === "tableHeader" ? "th" : "td";
                  return `<${tag}>${tiptapNodesToHtml(cell.content ?? [], includeAttachments)}</${tag}>`;
                })
                .join("");
              return `<tr>${cells}</tr>`;
            })
            .join("");
          return `<table>${rows}</table>`;
        }
        case "codeBlock": {
          if (!includeAttachments) return "";
          const code = node.content?.map((c) => c.text ?? "").join("") ?? "";
          return `<pre><code>${escapeHtml(code)}</code></pre>`;
        }
        case "mathBlock": {
          const formula = String(node.attrs?.formula ?? node.attrs?.latex ?? "");
          return `<pre class="math">$$${escapeHtml(formula)}$$</pre>`;
        }
        case "mermaidBlock": {
          const chart = String(node.attrs?.chart ?? node.attrs?.code ?? "");
          return `<pre class="mermaid">${escapeHtml(chart)}</pre>`;
        }
        case "bookmarkBlock": {
          const title = escapeHtml(String(node.attrs?.title ?? "Bookmark"));
          const rawUrl = String(node.attrs?.url ?? "");
          const caption = escapeHtml(String(node.attrs?.caption ?? ""));
          const href = isSafeHttpUrl(rawUrl)
            ? `<a href="${escapeHtml(rawUrl)}" rel="noopener noreferrer">${escapeHtml(rawUrl)}</a>`
            : "";
          return `<div class="bookmark"><strong>${title}</strong>${caption ? `<p>${caption}</p>` : ""}${href}</div>`;
        }
        case "embedBlock": {
          const mode = String(node.attrs?.mode ?? "attachment");
          const label = escapeHtml(String(node.attrs?.label ?? ""));
          const rawUrl = String(node.attrs?.url ?? "");
          if (mode === "synced") return `<aside class="callout"><p>${label}</p></aside>`;
          if (!includeAttachments) return "";
          if (mode === "image" && isSafeMediaUrl(rawUrl)) {
            return `<figure><img src="${escapeHtml(rawUrl)}" alt="${label}" /><figcaption>${label}</figcaption></figure>`;
          }
          return `<p class="attachment">${label}</p>`;
        }
        case "horizontalRule":
          return "<hr />";
        case "tocBlock":
        case "actionButton":
          return "";
        default:
          return node.content ? tiptapNodesToHtml(node.content, includeAttachments) : "";
      }
    })
    .filter(Boolean)
    .join("\n");
}

export function pageToHtml(
  page: Page,
  options: { subPages?: Page[]; includeSubPages?: boolean; includeAttachments?: boolean } = {}
): string {
  const includeAttachments = options.includeAttachments ?? true;
  const sections: string[] = [
    `<h1>${escapeHtml(page.title)}</h1>`,
    tiptapNodesToHtml(parseDoc(page.contentJson, page.plainText).content ?? [], includeAttachments),
  ];
  if (options.includeSubPages && options.subPages) {
    for (const sub of options.subPages) {
      sections.push("<hr />");
      sections.push(`<h2>${escapeHtml(sub.title)}</h2>`);
      sections.push(
        tiptapNodesToHtml(parseDoc(sub.contentJson, sub.plainText).content ?? [], includeAttachments)
      );
    }
  }
  const bodyHtml = sections.filter(Boolean).join("\n");

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(page.title)} — Notme Export</title>
<style>
  body { font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; color: #1F2328; background: #FFFFFF; max-width: 780px; margin: 48px auto; padding: 0 24px; line-height: 1.7; }
  h1 { font-size: 32px; letter-spacing: -0.02em; margin-bottom: 18px; }
  h2 { font-size: 22px; margin-top: 28px; }
  pre, code { font-family: "JetBrains Mono", monospace; font-size: 13px; }
  pre { background: #F5F5F4; border: 1px solid #E6E6E2; border-radius: 10px; padding: 14px; overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; margin: 16px 0; }
  th, td { border: 1px solid #E6E6E2; padding: 8px 10px; text-align: left; }
  th { background: #F5F5F4; font-weight: 600; }
  blockquote, .callout, .bookmark { border-left: 3px solid #4F46E5; background: #F9F9F8; padding: 10px 14px; border-radius: 8px; margin: 12px 0; }
  .columns { display: grid; gap: 12px; margin: 14px 0; }
  .columns .col { border: 1px solid #E6E6E2; border-radius: 8px; padding: 10px 12px; }
  .task-list { list-style: none; padding-left: 4px; }
  hr { border: 0; border-top: 1px solid #E6E6E2; margin: 28px 0; }
  img { max-width: 100%; border-radius: 8px; }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

export function workspaceToJsonBackup(payload: {
  workspace: Workspace | null;
  pages: Page[];
  databases: DatabaseDef[];
  databaseRows?: DatabaseRow[];
  tags?: Tag[];
  pageTags?: { pageId: string; tagNames: string[] }[];
  links?: PageLink[];
  snapshots?: Snapshot[];
  includeHistory?: boolean;
  canvasJson?: string | null;
  syncedBlocksJson?: string | null;
}): string {
  return JSON.stringify(
    {
      app: "Notme",
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      workspace: payload.workspace,
      pages: payload.pages,
      databases: payload.databases,
      databaseRows: payload.databaseRows ?? [],
      tags: payload.tags ?? [],
      pageTags: payload.pageTags ?? [],
      links: payload.links ?? [],
      snapshots: payload.includeHistory ? (payload.snapshots ?? []) : [],
      canvasJson: payload.canvasJson ?? null,
      syncedBlocksJson: payload.syncedBlocksJson ?? null,
    },
    null,
    2
  );
}

export async function saveTextExport(
  defaultFilename: string,
  content: string,
  mimeType: string
): Promise<boolean> {
  if (isTauriRuntime()) {
    const ext = defaultFilename.split(".").pop() ?? "txt";
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeTextFile } = await import("@tauri-apps/plugin-fs");
    const targetPath = await save({
      defaultPath: defaultFilename,
      filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
    });
    if (!targetPath) return false;
    await writeTextFile(targetPath, content);
    return true;
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = defaultFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function printHtmlAsPdf(htmlDocument: string): void {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  if (doc) {
    doc.open();
    doc.write(htmlDocument);
    doc.close();
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
  }
  setTimeout(() => iframe.remove(), 1500);
}

export interface ImportedPageData {
  oldId?: string;
  parentId?: string | null;
  title: string;
  contentJson: string;
  plainText: string;
  icon: string;
  kind?: PageKind;
  isFavorite?: boolean;
  coverUrl?: string | null;
  sortOrder?: number;
}

export interface ImportedWorkspaceBundle {
  pages: ImportedPageData[];
  databases: {
    oldId: string;
    pageId: string | null;
    title: string;
    schemaJson: string;
    viewsJson: string;
  }[];
  databaseRows: {
    databaseId: string;
    pageId: string | null;
    propertiesJson: string;
    sortOrder: number;
  }[];
  tags: { name: string; color: string }[];
  pageTags: { pageId: string; tagNames: string[] }[];
  links: { sourcePageId: string; targetPageId: string; linkText: string }[];
  canvasJson: string | null;
  syncedBlocksJson: string | null;
}

export function parseMarkdownImport(filename: string, rawText: string): ImportedPageData {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  let title = filename.replace(/\.(md|markdown|txt)$/i, "").trim() || "Catatan Impor";
  let bodyStart = 0;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("# ")) {
      title = trimmed.slice(2).trim() || title;
      bodyStart = i + 1;
    }
    break;
  }

  const contentNodes: JSONContent[] = [];
  const plainLines: string[] = [];

  for (const rawLine of lines.slice(bodyStart)) {
    const line = rawLine.trimEnd();
    if (!line.trim()) continue;
    if (line.startsWith("## ")) {
      const text = line.slice(3).trim();
      contentNodes.push({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] });
      plainLines.push(text);
    } else if (line.startsWith("### ")) {
      const text = line.slice(4).trim();
      contentNodes.push({ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text }] });
      plainLines.push(text);
    } else {
      contentNodes.push({ type: "paragraph", content: [{ type: "text", text: line }] });
      plainLines.push(line);
    }
  }

  if (contentNodes.length === 0) {
    contentNodes.push({ type: "paragraph", content: [] });
  }

  return {
    title,
    contentJson: JSON.stringify({ type: "doc", content: contentNodes }),
    plainText: plainLines.join("\n"),
    icon: "file-text",
  };
}

// [OPTIMASI-#4] Batasi ukuran & skema impor JSON agar aman terhadap file korup/terlalu besar
const MAX_JSON_IMPORT_BYTES = 10 * 1024 * 1024;
const MAX_JSON_IMPORT_PAGES = 2000;

export function parseJsonBackupImport(rawText: string): ImportedPageData[] {
  return parseJsonBackupBundle(rawText).pages;
}

export function parseJsonBackupBundle(rawText: string): ImportedWorkspaceBundle {
  if (rawText.length > MAX_JSON_IMPORT_BYTES) {
    throw new Error("Ukuran file backup JSON melebihi batas aman 10 MB.");
  }
  const parsed = JSON.parse(rawText) as
    | {
        pages?: Partial<Page>[];
        databases?: Partial<DatabaseDef>[];
        databaseRows?: Partial<DatabaseRow>[];
        tags?: Partial<Tag>[];
        pageTags?: { pageId?: string; tagNames?: string[] }[];
        links?: Partial<PageLink>[];
        canvasJson?: string | null;
        syncedBlocksJson?: string | null;
      }
    | Partial<Page>[];
  const obj = Array.isArray(parsed) ? { pages: parsed } : parsed;
  const rawPages = obj.pages ?? [];
  if (!Array.isArray(rawPages)) {
    throw new Error("Struktur backup JSON tidak valid: field pages harus berupa array.");
  }
  const pages: ImportedPageData[] = rawPages
    .filter((p) => p && typeof p.title === "string" && p.title.trim().length > 0)
    .slice(0, MAX_JSON_IMPORT_PAGES)
    .map((p) => {
      const rawCover = typeof p.coverUrl === "string" ? p.coverUrl : null;
      const safeCover =
        rawCover && (rawCover.startsWith("linear-gradient(") || isSafeMediaUrl(rawCover))
          ? rawCover
          : null;
      return {
        oldId: typeof p.id === "string" ? p.id : undefined,
        parentId: typeof p.parentId === "string" ? p.parentId : null,
        title: p.title!.trim().slice(0, 200),
        contentJson: typeof p.contentJson === "string" ? p.contentJson : "{}",
        plainText: typeof p.plainText === "string" ? p.plainText : "",
        icon: typeof p.icon === "string" ? p.icon.slice(0, 40) : "file-text",
        kind: p.kind === "database" ? "database" : "doc",
        isFavorite: Boolean(p.isFavorite),
        coverUrl: safeCover,
        sortOrder: typeof p.sortOrder === "number" ? p.sortOrder : 0,
      };
    });

  const databases = Array.isArray(obj.databases)
    ? obj.databases
        .filter((d) => d && typeof d.id === "string" && typeof d.title === "string")
        .map((d) => ({
          oldId: d.id!,
          pageId: typeof d.pageId === "string" ? d.pageId : null,
          title: d.title!,
          schemaJson: typeof d.schemaJson === "string" ? d.schemaJson : "[]",
          viewsJson: typeof d.viewsJson === "string" ? d.viewsJson : "[]",
        }))
    : [];

  const databaseRows = Array.isArray(obj.databaseRows)
    ? obj.databaseRows
        .filter((r) => r && typeof r.databaseId === "string" && typeof r.propertiesJson === "string")
        .map((r, idx) => ({
          databaseId: r.databaseId!,
          pageId: typeof r.pageId === "string" ? r.pageId : null,
          propertiesJson: r.propertiesJson!,
          sortOrder: typeof r.sortOrder === "number" ? r.sortOrder : idx,
        }))
    : [];

  const tags = Array.isArray(obj.tags)
    ? obj.tags
        .filter((t) => t && typeof t.name === "string" && t.name.trim().length > 0)
        .map((t) => ({
          name: t.name!.trim(),
          color: typeof t.color === "string" ? t.color : "#4F46E5",
        }))
    : [];

  const pageTags = Array.isArray(obj.pageTags)
    ? obj.pageTags.filter(
        (pt): pt is { pageId: string; tagNames: string[] } =>
          Boolean(pt && typeof pt.pageId === "string" && Array.isArray(pt.tagNames))
      )
    : [];

  const links = Array.isArray(obj.links)
    ? obj.links
        .filter((l) => l && typeof l.sourcePageId === "string" && typeof l.targetPageId === "string")
        .map((l) => ({
          sourcePageId: l.sourcePageId!,
          targetPageId: l.targetPageId!,
          linkText: typeof l.linkText === "string" ? l.linkText : "",
        }))
    : [];

  return {
    pages,
    databases,
    databaseRows,
    tags,
    pageTags,
    links,
    canvasJson: typeof obj.canvasJson === "string" ? obj.canvasJson : null,
    syncedBlocksJson: typeof obj.syncedBlocksJson === "string" ? obj.syncedBlocksJson : null,
  };
}
