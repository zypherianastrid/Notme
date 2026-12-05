import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { Columns2, Columns3, Columns4, Trash2 } from "lucide-react";
import { NotmeBadge, NotmeButton, NotmeInput, NotmeTextarea } from "@/components/ui";

export function ColumnsView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const cols = Math.min(4, Math.max(2, Number(node.attrs.cols ?? 2)));
  const rawItems = Array.isArray(node.attrs.items) ? (node.attrs.items as string[]) : [];
  const rawTitles = Array.isArray(node.attrs.titles) ? (node.attrs.titles as string[]) : [];
  const items = Array.from({ length: cols }, (_, i) => rawItems[i] ?? `Isi kolom ${i + 1}`);
  const titles = Array.from({ length: cols }, (_, i) => rawTitles[i] ?? `Kolom ${i + 1}`);

  const changeCols = (nextCols: 2 | 3 | 4) => {
    const nextItems = Array.from({ length: nextCols }, (_, i) => rawItems[i] ?? `Isi kolom ${i + 1}`);
    const nextTitles = Array.from({ length: nextCols }, (_, i) => rawTitles[i] ?? `Kolom ${i + 1}`);
    updateAttributes({ cols: nextCols, items: nextItems, titles: nextTitles });
  };

  const updateItem = (index: number, value: string) => {
    const nextItems = [...items];
    nextItems[index] = value;
    updateAttributes({ items: nextItems });
  };

  const updateTitle = (index: number, value: string) => {
    const nextTitles = [...titles];
    nextTitles[index] = value;
    updateAttributes({ titles: nextTitles });
  };

  const gridClass =
    cols === 4
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
      : cols === 3
        ? "grid-cols-1 sm:grid-cols-3"
        : "grid-cols-1 sm:grid-cols-2";

  return (
    <NodeViewWrapper
      data-testid="block-columns"
      contentEditable={false}
      className="group my-3 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-subtle)] p-3"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <NotmeBadge variant="accent">{cols} Kolom</NotmeBadge>
          <span className="text-xs text-[var(--notme-text-muted)]">Tata letak multi-kolom</span>
        </div>
        <div className="flex items-center gap-1">
          <NotmeButton
            variant={cols === 2 ? "subtle" : "ghost"}
            size="icon-sm"
            aria-label="2 Kolom"
            onClick={() => changeCols(2)}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
          <NotmeButton
            variant={cols === 3 ? "subtle" : "ghost"}
            size="icon-sm"
            aria-label="3 Kolom"
            onClick={() => changeCols(3)}
          >
            <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
          <NotmeButton
            variant={cols === 4 ? "subtle" : "ghost"}
            size="icon-sm"
            aria-label="4 Kolom"
            onClick={() => changeCols(4)}
          >
            <Columns4 className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
          <NotmeButton
            variant="ghost"
            size="icon-sm"
            aria-label="Hapus blok kolom"
            className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
            onClick={() => deleteNode()}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
        </div>
      </div>

      <div className={`grid gap-2.5 ${gridClass}`}>
        {items.map((text, idx) => (
          <div
            key={idx}
            className="rounded-[10px] border border-[var(--notme-border)] bg-[var(--notme-bg-app)] p-2.5"
          >
            <NotmeInput
              inputSize="sm"
              value={titles[idx]}
              onChange={(e) => updateTitle(idx, e.target.value)}
              className="mb-1 h-6 border-0 bg-transparent px-0 text-[11px] font-semibold tracking-[0.04em] text-[var(--notme-text-muted)] focus-visible:ring-0"
            />
            <NotmeTextarea
              rows={3}
              value={text}
              onChange={(e) => updateItem(idx, e.target.value)}
              placeholder={`Isi kolom ${idx + 1}...`}
              className="border-0 bg-transparent px-0 py-0 text-sm focus-visible:ring-0"
            />
          </div>
        ))}
      </div>
    </NodeViewWrapper>
  );
}
