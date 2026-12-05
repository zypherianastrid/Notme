import { useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { Bookmark, Check, Copy, Pencil, Trash2 } from "lucide-react";
import { NotmeBadge, NotmeButton, NotmeInput, notmeToast } from "@/components/ui";

export function BookmarkView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const title = String(node.attrs.title ?? "Bookmark");
  const url = String(node.attrs.url ?? "");
  const caption = String(node.attrs.caption ?? "");
  const [editing, setEditing] = useState(false);

  return (
    <NodeViewWrapper
      data-testid="block-bookmark"
      contentEditable={false}
      className="my-3.5 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-4"
    >
      <div className="mb-2 flex items-center gap-2">
        <Bookmark className="h-4 w-4 text-[var(--notme-accent)]" aria-hidden="true" />
        <NotmeBadge variant="accent">Bookmark Card</NotmeBadge>
        <span className="flex-1" />
        {url && (
          <NotmeButton
            variant="ghost"
            size="sm"
            leftIcon={<Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => {
              void navigator.clipboard?.writeText(url);
              notmeToast.success({ title: "Tautan disalin" });
            }}
          >
            Salin URL
          </NotmeButton>
        )}
        <NotmeButton
          variant="secondary"
          size="sm"
          leftIcon={
            editing ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            )
          }
          onClick={() => setEditing((v) => !v)}
        >
          {editing ? "Selesai" : "Edit"}
        </NotmeButton>
        <NotmeButton
          variant="ghost"
          size="icon-sm"
          aria-label="Hapus bookmark"
          onClick={() => deleteNode()}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </NotmeButton>
      </div>

      {editing ? (
        <div className="flex flex-col gap-2">
          <NotmeInput
            inputSize="sm"
            value={title}
            onChange={(e) => updateAttributes({ title: e.target.value })}
            placeholder="Judul bookmark..."
          />
          <NotmeInput
            inputSize="sm"
            value={url}
            onChange={(e) => updateAttributes({ url: e.target.value })}
            placeholder="URL / sumber..."
          />
          <NotmeInput
            inputSize="sm"
            value={caption}
            onChange={(e) => updateAttributes({ caption: e.target.value })}
            placeholder="Catatan ringkas..."
          />
        </div>
      ) : (
        <div>
          <div className="font-semibold text-[var(--notme-text-primary)]">{title}</div>
          {caption && (
            <div className="mt-1 text-xs text-[var(--notme-text-muted)]">{caption}</div>
          )}
          {url && (
            <div className="mt-2 truncate font-mono text-[11px] text-[var(--notme-accent-text)]">
              {url}
            </div>
          )}
        </div>
      )}
    </NodeViewWrapper>
  );
}
