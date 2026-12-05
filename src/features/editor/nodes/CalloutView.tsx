import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { AlertTriangle, CheckCircle2, Flame, Info, Lightbulb, Trash2 } from "lucide-react";
import { NotmeButton, NotmeDropdown, NotmeDropdownItem } from "@/components/ui";

const TONES = [
  { id: "accent", label: "Sorotan (Aksen)", icon: Lightbulb },
  { id: "info", label: "Info", icon: Info },
  { id: "success", label: "Sukses", icon: CheckCircle2 },
  { id: "warning", label: "Peringatan", icon: AlertTriangle },
  { id: "danger", label: "Penting / Bahaya", icon: Flame },
] as const;

export function CalloutView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const tone = String(node.attrs.tone ?? "accent");
  const toneMeta = TONES.find((t) => t.id === tone) ?? TONES[0];
  const IconComp = toneMeta.icon;

  const containerStyle =
    tone === "success"
      ? "border-[var(--notme-success-text)]/25 bg-[var(--notme-success-bg)] text-[var(--notme-success-text)]"
      : tone === "warning"
        ? "border-[var(--notme-warning-text)]/25 bg-[var(--notme-warning-bg)] text-[var(--notme-warning-text)]"
        : tone === "danger"
          ? "border-[var(--notme-danger-text)]/25 bg-[var(--notme-danger-bg)] text-[var(--notme-danger-text)]"
          : tone === "info"
            ? "border-[var(--notme-border)] bg-[var(--notme-bg-subtle)] text-[var(--notme-text-primary)]"
            : "border-[var(--notme-accent-border)] bg-[var(--notme-accent-tint)] text-[var(--notme-accent)]";

  return (
    <NodeViewWrapper
      data-testid="block-callout"
      data-callout-tone={tone}
      className={`group my-3 flex items-start gap-2.5 rounded-[12px] border px-3.5 py-3 transition-colors ${containerStyle}`}
    >
      <div contentEditable={false} className="shrink-0 pt-0.5 select-none">
        <NotmeDropdown
          trigger={
            <NotmeButton
              data-testid="callout-tone-btn"
              variant="ghost"
              size="icon-sm"
              aria-label="Ubah jenis callout"
              className="h-6 w-6 text-current"
            >
              <IconComp className="h-[17px] w-[17px]" aria-hidden="true" />
            </NotmeButton>
          }
        >
          {TONES.map((t) => {
            const ItemIcon = t.icon;
            return (
              <NotmeDropdownItem
                key={t.id}
                icon={<ItemIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                onSelect={() => updateAttributes({ tone: t.id, icon: t.id })}
              >
                {t.label}
              </NotmeDropdownItem>
            );
          })}
        </NotmeDropdown>
      </div>

      <NodeViewContent className="min-w-0 flex-1 text-sm leading-relaxed text-[var(--notme-text-primary)] outline-none" />

      <div contentEditable={false} className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-within:opacity-100">
        <NotmeButton
          variant="ghost"
          size="icon-sm"
          aria-label="Hapus callout"
          className="h-6 w-6 text-[var(--notme-text-muted)]"
          onClick={() => deleteNode()}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </NotmeButton>
      </div>
    </NodeViewWrapper>
  );
}
