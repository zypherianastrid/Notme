import type { JSONContent } from "@tiptap/react";
import { isTauriRuntime, type DatabaseDef, type Page, type Snapshot, type Workspace } from "./tauri-api";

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

export function tiptapDocToMarkdown(contentJson: string, fallbackPlainText: string): string {
  const doc = parseDoc(contentJson, fallbackPlainText);
  const blocks = doc.content ?? [];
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
          lines.push(`- ${serializeInline(item.content?.[0]?.content)}`);
        }
        break;
      case "orderedList":
        (node.content ?? []).forEach((item, idx) => {
          lines.push(`${idx + 1}. ${serializeInline(item.content?.[0]?.content)}`);
        });
        break;
      case "taskList":
        for (const item of node.content ?? []) {
          const checked = item.attrs?.checked ? "x" : " ";
          lines.push(`- [${checked}] ${serializeInline(item.content?.[0]?.content)}`);
        }
        break;
      case "blockquote":
        lines.push(`> ${serializeInline(node.content?.[0]?.content ?? node.content)}`);
        break;
      case "codeBlock": {
        const lang = String(node.attrs?.language ?? "");
        const code = node.content?.map((c) => c.text ?? "").join("") ?? "";
        lines.push(`\`\`\`${lang}\n${code}\n\`\`\``);
        break;
      }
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
      case "callout":
        lines.push(`> **Catatan:** ${serializeInline(node.content)}`);
        break;
      case "horizontalRule":
        lines.push("---");
        break;
      default:
        lines.push(serializeInline(node.content));
        break;
    }
  }

  return lines.join("\n\n").trim();
}

export function pageToMarkdown(
  page: Page,
  options: {
    subPages?: Page[];
    snapshots?: Snapshot[];
    includeSubPages?: boolean;
    includeHistory?: boolean;
  } = {}
): string {
  const parts: string[] = [`# ${page.title}`, tiptapDocToMarkdown(page.contentJson, page.plainText)];

  if (options.includeSubPages && options.subPages && options.subPages.length > 0) {
    parts.push("---");
    for (const sub of options.subPages) {
      parts.push(`## ${sub.title}`);
      parts.push(tiptapDocToMarkdown(sub.contentJson, sub.plainText));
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

export function pageToHtml(
  page: Page,
  options: { subPages?: Page[]; includeSubPages?: boolean } = {}
): string {
  const md = pageToMarkdown(page, {
    subPages: options.subPages,
    includeSubPages: options.includeSubPages,
  });
  const bodyHtml = md
    .split(/\n{2,}/)
    .map((chunk) => {
      if (chunk.startsWith("# ")) return `<h1>${escapeHtml(chunk.slice(2))}</h1>`;
      if (chunk.startsWith("## ")) return `<h2>${escapeHtml(chunk.slice(3))}</h2>`;
      if (chunk.startsWith("### ")) return `<h3>${escapeHtml(chunk.slice(4))}</h3>`;
      if (chunk.startsWith("```")) {
        const inner = chunk.replace(/^```[^\n]*\n?/, "").replace(/\n?```$/, "");
        return `<pre><code>${escapeHtml(inner)}</code></pre>`;
      }
      if (chunk === "---") return "<hr />";
      return `<p>${escapeHtml(chunk).replace(/\n/g, "<br />")}</p>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(page.title)} — Notme Export</title>
<style>
  body { font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; color: #1F2328; background: #FFFFFF; max-width: 760px; margin: 48px auto; padding: 0 24px; line-height: 1.7; }
  h1 { font-size: 32px; letter-spacing: -0.02em; margin-bottom: 18px; }
  h2 { font-size: 22px; margin-top: 28px; }
  pre { background: #F5F5F4; border: 1px solid #E6E6E2; border-radius: 10px; padding: 14px; overflow-x: auto; font-family: "JetBrains Mono", monospace; font-size: 13px; }
  hr { border: 0; border-top: 1px solid #E6E6E2; margin: 28px 0; }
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
  snapshots?: Snapshot[];
  includeHistory?: boolean;
}): string {
  return JSON.stringify(
    {
      app: "Notme",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      workspace: payload.workspace,
      pages: payload.pages,
      databases: payload.databases,
      snapshots: payload.includeHistory ? (payload.snapshots ?? []) : [],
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
  title: string;
  contentJson: string;
  plainText: string;
  icon: string;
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
  if (rawText.length > MAX_JSON_IMPORT_BYTES) {
    throw new Error("Ukuran file backup JSON melebihi batas aman 10 MB.");
  }
  const parsed = JSON.parse(rawText) as { pages?: Partial<Page>[] } | Partial<Page>[];
  const rawPages = Array.isArray(parsed) ? parsed : parsed.pages ?? [];
  if (!Array.isArray(rawPages)) {
    throw new Error("Struktur backup JSON tidak valid: field pages harus berupa array.");
  }
  return rawPages
    .filter((p) => p && typeof p.title === "string" && p.title.trim().length > 0)
    .slice(0, MAX_JSON_IMPORT_PAGES)
    .map((p) => ({
      title: p.title!.trim().slice(0, 200),
      contentJson: typeof p.contentJson === "string" ? p.contentJson : "{}",
      plainText: typeof p.plainText === "string" ? p.plainText : "",
      icon: typeof p.icon === "string" ? p.icon.slice(0, 40) : "file-text",
    }));
}
