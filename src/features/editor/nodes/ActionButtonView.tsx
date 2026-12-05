import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { Play, Settings2, Trash2 } from "lucide-react";
import {
  NotmeBadge,
  NotmeButton,
  NotmeInput,
  NotmeSelect,
  notmeToast,
} from "@/components/ui";
import { getLocalDateString } from "@/lib/date";
import { tauriApi } from "@/lib/tauri-api";
import { useWorkspaceStore } from "@/stores";

type ButtonActionKind =
  | "add_todo"
  | "insert_date"
  | "insert_heading"
  | "insert_callout"
  | "insert_divider"
  | "add_db_row";

export function ActionButtonView({
  node,
  editor,
  getPos,
  updateAttributes,
  deleteNode,
}: NodeViewProps) {
  const queryClient = useQueryClient();
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const [configuring, setConfiguring] = useState(false);
  const label = String(node.attrs.label ?? "Tambah Tugas Baru");
  const action = (node.attrs.action ?? "add_todo") as ButtonActionKind;
  const payload = String(node.attrs.payload ?? "Tugas baru");

  const runAction = async () => {
    const pos =
      typeof getPos === "function" ? getPos() + node.nodeSize : editor.state.doc.content.size;

    if (action === "add_db_row" && activeWorkspaceId) {
      const dbs = await tauriApi.listDatabases(activeWorkspaceId);
      const targetDb = dbs[0];
      if (!targetDb) {
        notmeToast.info({ title: "Belum ada database di workspace ini" });
        return;
      }
      const existingRows = await tauriApi.listDatabaseRows(targetDb.id);
      await tauriApi.upsertDatabaseRow({
        databaseId: targetDb.id,
        propertiesJson: JSON.stringify({
          done: false,
          title: payload || "Item dari Tombol",
          status: "Backlog",
          priority: "Sedang",
        }),
        sortOrder: existingRows.length,
      });
      void queryClient.invalidateQueries({ queryKey: ["database-rows", targetDb.id] });
      notmeToast.success({ title: `Baris ditambahkan ke "${targetDb.title}"` });
      return;
    }

    if (action === "add_todo") {
      editor
        .chain()
        .focus()
        .insertContentAt(pos, {
          type: "taskList",
          content: [
            {
              type: "taskItem",
              attrs: { checked: false },
              content: [{ type: "paragraph", content: [{ type: "text", text: payload || "Tugas baru" }] }],
            },
          ],
        })
        .run();
      notmeToast.success({ title: "To-do baru ditambahkan" });
      return;
    }

    if (action === "insert_date") {
      const today = getLocalDateString();
      editor
        .chain()
        .focus()
        .insertContentAt(pos, {
          type: "paragraph",
          content: [{ type: "text", text: `${payload ? `${payload}: ` : ""}${today}` }],
        })
        .run();
      notmeToast.success({ title: `Tanggal ${today} disisipkan` });
      return;
    }

    if (action === "insert_heading") {
      editor
        .chain()
        .focus()
        .insertContentAt(pos, {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: payload || "Bagian Baru" }],
        })
        .run();
      return;
    }

    if (action === "insert_callout") {
      editor
        .chain()
        .focus()
        .insertContentAt(pos, {
          type: "callout",
          attrs: { tone: "accent", icon: "lightbulb" },
          content: [{ type: "paragraph", content: [{ type: "text", text: payload || "Sorotan penting." }] }],
        })
        .run();
      return;
    }

    editor
      .chain()
      .focus()
      .insertContentAt(pos, [{ type: "horizontalRule" }, { type: "paragraph" }])
      .run();
  };

  return (
    <NodeViewWrapper
      data-testid="block-action-button"
      contentEditable={false}
      className="group my-2.5 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-subtle)] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <NotmeButton
            data-testid="action-button-trigger"
            variant="primary"
            size="sm"
            leftIcon={<Play className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => void runAction()}
          >
            {label}
          </NotmeButton>
          <NotmeBadge variant="neutral">Automation Button</NotmeBadge>
        </div>

        <div className="flex items-center gap-1">
          <NotmeButton
            variant={configuring ? "subtle" : "ghost"}
            size="icon-sm"
            aria-label="Atur tombol aksi"
            onClick={() => setConfiguring((prev) => !prev)}
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
          <NotmeButton
            variant="ghost"
            size="icon-sm"
            aria-label="Hapus tombol"
            className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
            onClick={() => deleteNode()}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
        </div>
      </div>

      {configuring && (
        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[var(--notme-border)] pt-3 sm:grid-cols-3">
          <NotmeInput
            inputSize="sm"
            value={label}
            onChange={(e) => updateAttributes({ label: e.target.value })}
            placeholder="Label tombol"
          />
          <NotmeSelect
            value={action}
            onValueChange={(v) => updateAttributes({ action: v })}
            options={[
              { value: "add_todo", label: "Sisipkan To-do" },
              { value: "insert_date", label: "Sisipkan Tanggal Hari Ini" },
              { value: "insert_heading", label: "Sisipkan Heading 2" },
              { value: "insert_callout", label: "Sisipkan Callout" },
              { value: "add_db_row", label: "Tambah Baris ke Database" },
              { value: "insert_divider", label: "Sisipkan Pembatas" },
            ]}
          />
          <NotmeInput
            inputSize="sm"
            value={payload}
            onChange={(e) => updateAttributes({ payload: e.target.value })}
            placeholder="Teks yang disisipkan"
          />
        </div>
      )}
    </NodeViewWrapper>
  );
}
