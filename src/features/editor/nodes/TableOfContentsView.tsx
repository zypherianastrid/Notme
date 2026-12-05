import { useEffect, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { ListTree, Trash2 } from "lucide-react";
import { NotmeBadge, NotmeButton } from "@/components/ui";

interface TocItem {
  id: string;
  level: number;
  text: string;
  pos: number;
}

export function TableOfContentsView({ editor, deleteNode }: NodeViewProps) {
  const [headings, setHeadings] = useState<TocItem[]>([]);

  useEffect(() => {
    const collect = () => {
      const next: TocItem[] = [];
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "heading") {
          next.push({
            id: `toc-${pos}`,
            level: Number(node.attrs.level ?? 1),
            text: node.textContent.trim() || "(Tanpa judul)",
            pos,
          });
        } else if (node.type.name === "toggle" && node.attrs.level) {
          next.push({
            id: `toc-${pos}`,
            level: Number(node.attrs.level),
            text: String(node.attrs.title ?? "(Toggle Heading)"),
            pos,
          });
        }
      });
      setHeadings(next);
    };

    collect();
    editor.on("update", collect);
    return () => {
      editor.off("update", collect);
    };
  }, [editor]);

  const jumpTo = (pos: number) => {
    editor.chain().focus().setTextSelection(pos + 1).run();
    const dom = editor.view.nodeDOM(pos);
    if (dom instanceof HTMLElement) {
      dom.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  return (
    <NodeViewWrapper
      data-testid="block-toc"
      contentEditable={false}
      className="notme-interactive-card my-3 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-subtle)] p-4"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
          <ListTree className="h-3.5 w-3.5 text-[var(--notme-accent)]" aria-hidden="true" />
          <span>DAFTAR ISI (TABLE OF CONTENTS)</span>
        </div>
        <div className="flex items-center gap-1">
          <NotmeBadge variant="neutral">{headings.length} bagian</NotmeBadge>
          <NotmeButton
            variant="ghost"
            size="icon-sm"
            aria-label="Hapus daftar isi"
            onClick={() => deleteNode()}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
        </div>
      </div>

      {headings.length === 0 ? (
        <div className="py-1 text-xs text-[var(--notme-text-muted)]">
          Tambahkan Heading 1–3 untuk mengisi daftar isi otomatis.
        </div>
      ) : (
        <div className="flex flex-col gap-0.5">
          {headings.map((h) => (
            <NotmeButton
              key={h.id}
              variant="ghost"
              size="sm"
              className="h-7 justify-start px-2 text-left text-[13px] font-normal text-[var(--notme-text-primary)] hover:text-[var(--notme-accent-text)]"
              style={{ paddingLeft: `${8 + (h.level - 1) * 14}px` }}
              onClick={() => jumpTo(h.pos)}
            >
              <span className="truncate underline decoration-[var(--notme-border-strong)] underline-offset-4">
                {h.text}
              </span>
            </NotmeButton>
          ))}
        </div>
      )}
    </NodeViewWrapper>
  );
}
