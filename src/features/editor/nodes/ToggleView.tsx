import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { ChevronRight, Trash2 } from "lucide-react";
import { NotmeButton, NotmeDropdown, NotmeDropdownItem, NotmeInput } from "@/components/ui";
import { cn } from "@/lib/cn";

export function ToggleView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const isOpen = Boolean(node.attrs.open ?? true);
  const title = String(node.attrs.title ?? "Toggle blok");
  const level = node.attrs.level ? Number(node.attrs.level) : null;

  const titleTypography =
    level === 1
      ? "h-auto px-0 py-0 text-[24px] font-bold tracking-tight leading-tight"
      : level === 2
        ? "h-auto px-0 py-0 text-[20px] font-semibold tracking-tight leading-tight"
        : level === 3
          ? "h-auto px-0 py-0 text-[17px] font-semibold leading-snug"
          : "h-7 px-0 text-sm font-medium";

  return (
    <NodeViewWrapper
      data-testid="block-toggle"
      data-toggle-level={level ?? "default"}
      className="group my-2 rounded-[10px] border border-[var(--notme-border)] bg-[var(--notme-bg-subtle)] px-3 py-2"
    >
      <div className="flex items-center gap-1.5">
        <NotmeButton
          variant="ghost"
          size="icon-sm"
          className="h-6 w-6 shrink-0"
          aria-label={isOpen ? "Tutup toggle" : "Buka toggle"}
          onClick={() => updateAttributes({ open: !isOpen })}
        >
          <ChevronRight
            className={cn(
              "h-4 w-4 transition-transform duration-150",
              isOpen && "rotate-90"
            )}
            aria-hidden="true"
          />
        </NotmeButton>

        <NotmeInput
          inputSize="sm"
          value={title}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          className={cn(
            "flex-1 border-0 bg-transparent focus-visible:ring-0",
            titleTypography
          )}
          placeholder={level ? `Toggle Heading ${level}` : "Judul bagian terlipat..."}
        />

        <div contentEditable={false} className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-within:opacity-100">
          <NotmeDropdown
            trigger={
              <NotmeButton variant="ghost" size="sm" className="h-6 px-1.5 text-[11px] text-[var(--notme-text-muted)]">
                {level ? `H${level}` : "Normal"}
              </NotmeButton>
            }
          >
            <NotmeDropdownItem onSelect={() => updateAttributes({ level: null })}>Normal Toggle</NotmeDropdownItem>
            <NotmeDropdownItem onSelect={() => updateAttributes({ level: 1 })}>Toggle H1</NotmeDropdownItem>
            <NotmeDropdownItem onSelect={() => updateAttributes({ level: 2 })}>Toggle H2</NotmeDropdownItem>
            <NotmeDropdownItem onSelect={() => updateAttributes({ level: 3 })}>Toggle H3</NotmeDropdownItem>
          </NotmeDropdown>
          <NotmeButton
            variant="ghost"
            size="icon-sm"
            aria-label="Hapus toggle"
            className="h-6 w-6"
            onClick={() => deleteNode()}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
        </div>
      </div>

      {isOpen && (
        <div className="mt-1.5 border-l-2 border-[var(--notme-border)] pl-5">
          <NodeViewContent className="text-sm text-[var(--notme-text-primary)]" />
        </div>
      )}
    </NodeViewWrapper>
  );
}
