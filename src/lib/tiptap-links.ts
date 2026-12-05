import type { JSONContent } from "@tiptap/react";
import type { SyncLinkTarget } from "@/lib/tauri-api";

export function parseDocContentJson(rawContentJson: string, fallbackPlainText = ""): JSONContent {
  if (rawContentJson && rawContentJson !== "{}") {
    try {
      const parsed = JSON.parse(rawContentJson) as JSONContent;
      if (parsed && parsed.type === "doc") {
        return {
          ...parsed,
          content: Array.isArray(parsed.content) ? parsed.content : [],
        };
      }
    } catch {
      // Fallback to paragraph with plainText
    }
  }
  return {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: fallbackPlainText ? [{ type: "text", text: fallbackPlainText }] : [],
      },
    ],
  };
}

export function extractWikiLinksFromDoc(doc: JSONContent): SyncLinkTarget[] {
  const seen = new Set<string>();
  const found: SyncLinkTarget[] = [];
  const walk = (node: JSONContent) => {
    if (node.type === "wikiLink" && node.attrs?.pageId) {
      const targetPageId = String(node.attrs.pageId);
      if (!seen.has(targetPageId)) {
        seen.add(targetPageId);
        found.push({
          targetPageId,
          sourceBlockId: null,
          linkText: String(node.attrs.title ?? ""),
        });
      }
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) walk(child);
    }
  };
  walk(doc);
  return found;
}

export function extractPlainTextFromDoc(doc: JSONContent): string {
  const inlineText = (node: JSONContent): string => {
    if (node.type === "text") return node.text ?? "";
    if (node.type === "wikiLink") return String(node.attrs?.title ?? "");
    if (Array.isArray(node.content)) {
      return node.content.map(inlineText).join("");
    }
    return "";
  };
  if (!Array.isArray(doc.content)) return "";
  return doc.content
    .map(inlineText)
    .map((line) => line.trimEnd())
    .filter((line, idx, arr) => line.length > 0 || idx < arr.length - 1)
    .join("\n")
    .trim();
}

function hasWikiLink(node: JSONContent, targetPageId: string): boolean {
  if (node.type === "wikiLink" && String(node.attrs?.pageId ?? "") === targetPageId) {
    return true;
  }
  if (Array.isArray(node.content)) {
    return node.content.some((c) => hasWikiLink(c, targetPageId));
  }
  return false;
}

function filterOutWikiLink(nodes: JSONContent[], targetPageId: string): JSONContent[] {
  return nodes
    .filter((n) => !(n.type === "wikiLink" && String(n.attrs?.pageId ?? "") === targetPageId))
    .map((n) =>
      Array.isArray(n.content)
        ? { ...n, content: filterOutWikiLink(n.content, targetPageId) }
        : n
    );
}

export function upsertWikiLinkInDocJson(
  rawContentJson: string,
  fallbackPlainText: string,
  targetPageId: string,
  title: string
): { contentJson: string; plainText: string } {
  const doc = parseDocContentJson(rawContentJson, fallbackPlainText);
  if (hasWikiLink(doc, targetPageId)) {
    return {
      contentJson: JSON.stringify(doc),
      plainText: extractPlainTextFromDoc(doc),
    };
  }
  const nextDoc: JSONContent = {
    type: "doc",
    content: [
      ...(doc.content ?? []),
      {
        type: "paragraph",
        content: [
          {
            type: "wikiLink",
            attrs: { pageId: targetPageId, title },
          },
        ],
      },
    ],
  };
  return {
    contentJson: JSON.stringify(nextDoc),
    plainText: extractPlainTextFromDoc(nextDoc),
  };
}

export function removeWikiLinkFromDocJson(
  rawContentJson: string,
  fallbackPlainText: string,
  targetPageId: string
): { contentJson: string; plainText: string } {
  const doc = parseDocContentJson(rawContentJson, fallbackPlainText);
  const cleanedContent = filterOutWikiLink(doc.content ?? [], targetPageId);
  const nextDoc: JSONContent = {
    type: "doc",
    content: cleanedContent.length > 0 ? cleanedContent : [{ type: "paragraph", content: [] }],
  };
  return {
    contentJson: JSON.stringify(nextDoc),
    plainText: extractPlainTextFromDoc(nextDoc),
  };
}
