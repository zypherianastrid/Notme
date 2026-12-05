import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Placeholder from "@tiptap/extension-placeholder";
import Table from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TableRow from "@tiptap/extension-table-row";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { ArrowDown, ArrowUp, GripVertical, Plus, Table2, Trash2 } from "lucide-react";
import {
  NotmeButton,
  NotmeDropdown,
  NotmeDropdownItem,
  NotmeDropdownSeparator,
  notmeToast,
} from "@/components/ui";
import { tauriApi, toPageSummary, type Page, type PageSummary, type SyncLinkTarget } from "@/lib/tauri-api";
import { extractWikiLinksFromDoc, parseDocContentJson } from "@/lib/tiptap-links";
import { useWorkspaceStore } from "@/stores";
import { ActionButtonNode } from "./extensions/ActionButtonNode";
import { BookmarkNode } from "./extensions/BookmarkNode";
import { CalloutNode } from "./extensions/CalloutNode";
import { CodeBlockNode } from "./extensions/CodeBlockNode";
import { ColumnsNode } from "./extensions/ColumnsNode";
import { EmbedNode } from "./extensions/EmbedNode";
import { FindHighlightExtension } from "./extensions/FindHighlightExtension";
import { MathNode } from "./extensions/MathNode";
import { MermaidNode } from "./extensions/MermaidNode";
import { TableOfContentsNode } from "./extensions/TableOfContentsNode";
import { TextColorMark } from "./extensions/TextColorMark";
import { ToggleNode } from "./extensions/ToggleNode";
import { WikiLinkNode } from "./extensions/WikiLinkNode";
import { activeFlushHandlers } from "./flushSaves";
import { moveTopLevelBlockTx } from "./blockOps";
import { FloatingToolbar } from "./FloatingToolbar";
import type { OutlineHeading } from "./PageInspectorRail";
import {
  SlashCommandMenu,
  filterSlashCommands,
  type SlashActionEvent,
  type SlashCommandItem,
  type SlashRunContext,
} from "./SlashCommandMenu";
import { WikiLinkMenu } from "./WikiLinkMenu";

interface TriggerState {
  kind: "slash" | "wikilink" | null;
  query: string;
  range: { from: number; to: number };
  position: { top: number; left: number };
}

const EMPTY_TRIGGER: TriggerState = {
  kind: null,
  query: "",
  range: { from: 0, to: 0 },
  position: { top: 0, left: 0 },
};

function extractHeadings(editor: Editor): OutlineHeading[] {
  const result: OutlineHeading[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "heading") {
      result.push({
        id: `h-${pos}`,
        level: Number(node.attrs.level ?? 1),
        text: node.textContent,
        pos,
      });
    } else if (node.type.name === "toggle" && node.attrs.level) {
      result.push({
        id: `h-${pos}`,
        level: Number(node.attrs.level),
        text: String(node.attrs.title ?? "Toggle Heading"),
        pos,
      });
    }
  });
  return result;
}

function detectCursorTrigger(editor: Editor): TriggerState {
  const { selection } = editor.state;
  if (!selection.empty) return EMPTY_TRIGGER;

  const { $from } = selection;
  const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");

  const wikiMatch = textBefore.match(/\[\[([^\[\]]*)$/);
  if (wikiMatch) {
    const start = $from.pos - wikiMatch[0].length;
    const coords = editor.view.coordsAtPos($from.pos);
    return {
      kind: "wikilink",
      query: wikiMatch[1],
      range: { from: start, to: $from.pos },
      position: { top: coords.bottom + 6, left: coords.left },
    };
  }

  const slashMatch = textBefore.match(/(?:^|\s)\/([a-zA-Z0-9_-]*)$/);
  if (slashMatch) {
    const slashTokenLen = slashMatch[1].length + 1;
    const start = $from.pos - slashTokenLen;
    const coords = editor.view.coordsAtPos($from.pos);
    return {
      kind: "slash",
      query: slashMatch[1],
      range: { from: start, to: $from.pos },
      position: { top: coords.bottom + 6, left: coords.left },
    };
  }

  return EMPTY_TRIGGER;
}

interface NotmeEditorProps {
  page: Page;
  onHeadingsChange: (headings: OutlineHeading[]) => void;
  onSaveStatusChange: (status: "saved" | "saving") => void;
  onSaved?: () => void;
  onEditorReady?: (editor: Editor | null) => void;
  onSlashAction?: (action: SlashActionEvent) => void;
}

interface PendingSavePayload {
  pageId: string;
  workspaceId: string;
  contentJson: string;
  plainText: string;
  linkTargets: SyncLinkTarget[];
}

export function NotmeEditor({
  page,
  onHeadingsChange,
  onSaveStatusChange,
  onSaved,
  onEditorReady,
  onSlashAction,
}: NotmeEditorProps) {
  const { pages, activeWorkspaceId, upsertPageSummary } = useWorkspaceStore();
  const [trigger, setTrigger] = useState<TriggerState>(EMPTY_TRIGGER);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [inTable, setInTable] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPayloadRef = useRef<PendingSavePayload | null>(null);
  const lastSavedContentJsonRef = useRef<string>(page.contentJson);
  const callbacksRef = useRef({ onSaveStatusChange, onSaved });
  callbacksRef.current = { onSaveStatusChange, onSaved };

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const payload = pendingPayloadRef.current;
    if (!payload) return;
    pendingPayloadRef.current = null;

    try {
      await tauriApi.updatePage({
        id: payload.pageId,
        contentJson: payload.contentJson,
        plainText: payload.plainText,
      });
      await tauriApi.syncPageLinks(payload.workspaceId, payload.pageId, payload.linkTargets);
      lastSavedContentJsonRef.current = payload.contentJson;
      callbacksRef.current.onSaveStatusChange("saved");
      callbacksRef.current.onSaved?.();
    } catch (err) {
      callbacksRef.current.onSaveStatusChange("saved");
      notmeToast.error({
        title: "Gagal menyimpan otomatis",
        description: err instanceof Error ? err.message : "Periksa izin penyimpanan lokal.",
      });
    }
  }, []);

  const slashItems = useMemo(
    () => (trigger.kind === "slash" ? filterSlashCommands(trigger.query) : []),
    [trigger.kind, trigger.query]
  );

  const wikiPages = useMemo(() => {
    if (trigger.kind !== "wikilink") return [];
    const q = trigger.query.trim().toLowerCase();
    return pages.filter((p) => p.title.toLowerCase().includes(q)).slice(0, 8);
  }, [trigger.kind, trigger.query, pages]);

  const refState = useRef({
    trigger,
    selectedIndex,
    slashItems,
    wikiPages,
    pages,
    activeWorkspaceId,
    slashContext: { pageTitle: page.title, onAction: onSlashAction } as SlashRunContext,
  });
  refState.current = {
    trigger,
    selectedIndex,
    slashItems,
    wikiPages,
    pages,
    activeWorkspaceId,
    slashContext: { pageTitle: page.title, onAction: onSlashAction },
  };

  const insertWikiLink = (editorInstance: Editor, target: PageSummary, range: { from: number; to: number }) => {
    editorInstance
      .chain()
      .focus()
      .deleteRange(range)
      .insertContent([
        {
          type: "wikiLink",
          attrs: { pageId: target.id, title: target.title },
        },
        { type: "text", text: " " },
      ])
      .run();
    setTrigger(EMPTY_TRIGGER);
  };

  const createAndLinkPage = async (editorInstance: Editor, title: string, range: { from: number; to: number }) => {
    if (!activeWorkspaceId) return;
    const created = await tauriApi.createPage({
      workspaceId: activeWorkspaceId,
      title,
      icon: "file-text",
    });
    const summary = toPageSummary(created);
    upsertPageSummary(summary);
    insertWikiLink(editorInstance, summary, range);
  };

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          codeBlock: false,
        }),
        TextColorMark,
        CodeBlockNode,
        CalloutNode,
        BookmarkNode,
        ToggleNode,
        TableOfContentsNode,
        ActionButtonNode,
        ColumnsNode,
        MathNode,
        MermaidNode,
        WikiLinkNode,
        EmbedNode,
        FindHighlightExtension,
        TaskList,
        TaskItem.configure({ nested: true }),
        Table.configure({ resizable: true }),
        TableRow,
        TableHeader,
        TableCell,
        Placeholder.configure({
          placeholder: "Ketik '/' untuk menyisipkan blok, atau '[[' untuk menautkan halaman...",
        }),
      ],
      content: parseDocContentJson(page.contentJson, page.plainText),
      editorProps: {
        attributes: {
          class: "notme-prosemirror focus:outline-none min-h-[360px] text-[15px] leading-[1.7]",
        },
        handleKeyDown: (view, event) => {
          const cur = refState.current;
          if (!cur.trigger.kind) return false;

          const count =
            cur.trigger.kind === "slash" ? cur.slashItems.length : cur.wikiPages.length;

          if (event.key === "ArrowDown") {
            event.preventDefault();
            setSelectedIndex((prev) => (count > 0 ? (prev + 1) % count : 0));
            return true;
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setSelectedIndex((prev) => (count > 0 ? (prev - 1 + count) % count : 0));
            return true;
          }
          if (event.key === "Escape") {
            event.preventDefault();
            setTrigger(EMPTY_TRIGGER);
            return true;
          }
          if (event.key === "Enter") {
            const ed = (view as unknown as { editor?: Editor }).editor;
            if (!ed) return false;
            if (cur.trigger.kind === "slash" && cur.slashItems[cur.selectedIndex]) {
              event.preventDefault();
              cur.slashItems[cur.selectedIndex].run(ed, cur.trigger.range, cur.slashContext);
              setTrigger(EMPTY_TRIGGER);
              return true;
            }
            if (cur.trigger.kind === "wikilink") {
              event.preventDefault();
              const chosen = cur.wikiPages[cur.selectedIndex];
              if (chosen) {
                insertWikiLink(ed, chosen, cur.trigger.range);
              } else if (cur.trigger.query.trim()) {
                void createAndLinkPage(ed, cur.trigger.query.trim(), cur.trigger.range);
              }
              return true;
            }
          }
          return false;
        },
      },
      onCreate: ({ editor: ed }) => {
        (ed.view as unknown as { editor?: Editor }).editor = ed;
        onHeadingsChange(extractHeadings(ed));
        onEditorReady?.(ed);
      },
      onTransaction: ({ editor: ed }) => {
        setInTable(ed.isActive("table"));
      },
      onSelectionUpdate: ({ editor: ed }) => {
        const next = detectCursorTrigger(ed);
        setTrigger(next);
        setInTable(ed.isActive("table"));
        if (!next.kind) setSelectedIndex(0);
      },
      onUpdate: ({ editor: ed }) => {
        const next = detectCursorTrigger(ed);
        setTrigger(next);
        setInTable(ed.isActive("table"));
        setSelectedIndex(0);
        onHeadingsChange(extractHeadings(ed));

        const docJson = ed.getJSON();
        pendingPayloadRef.current = {
          pageId: page.id,
          workspaceId: page.workspaceId,
          contentJson: JSON.stringify(docJson),
          plainText: ed.getText(),
          linkTargets: extractWikiLinksFromDoc(docJson),
        };

        onSaveStatusChange("saving");
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          void flushPendingSave();
        }, 350);
      },
    },
    [page.id]
  );

  // [TAHAP-1 F-02] Sinkronkan bila contentJson berubah dari luar (Graph/mention/restore) dan editor tidak kotor
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (pendingPayloadRef.current) return;
    if (page.contentJson === lastSavedContentJsonRef.current) return;
    lastSavedContentJsonRef.current = page.contentJson;
    editor.commands.setContent(parseDocContentJson(page.contentJson, page.plainText), false);
    onHeadingsChange(extractHeadings(editor));
  }, [editor, page.id, page.contentJson, page.plainText, onHeadingsChange]);

  useEffect(() => {
    if (editor && !editor.isDestroyed) {
      onEditorReady?.(editor);
    }
  });

  // [TAHAP-1 F-01] Flush pending auto-save saat ganti halaman, unmount, atau tab/window ditutup
  useEffect(() => {
    activeFlushHandlers.add(flushPendingSave);
    const handleBeforeUnload = () => {
      void flushPendingSave();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        void flushPendingSave();
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      activeFlushHandlers.delete(flushPendingSave);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      void flushPendingSave();
    };
  }, [page.id, flushPendingSave]);

  const moveActiveBlock = (direction: -1 | 1) => {
    if (!editor) return;
    moveTopLevelBlockTx(editor, direction);
  };

  const deleteActiveBlock = () => {
    if (!editor) return;
    const { $from } = editor.state.selection;
    if ($from.depth < 1) return;
    const from = $from.before(1);
    const to = $from.after(1);
    editor.chain().focus().deleteRange({ from, to }).run();
  };

  return (
    <div data-testid="notme-tiptap-editor" className="group relative">
      {editor && inTable && (
        <div
          data-testid="table-controls-bar"
          className="mb-2 flex flex-wrap items-center gap-1 rounded-[10px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] px-2.5 py-1.5 text-xs shadow-[var(--notme-shadow-sm)]"
        >
          <Table2 className="mr-1 h-3.5 w-3.5 text-[var(--notme-accent)]" aria-hidden="true" />
          <NotmeButton
            data-testid="table-add-row"
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            leftIcon={<Plus className="h-3 w-3" aria-hidden="true" />}
            onClick={() => editor.chain().focus().addRowAfter().run()}
          >
            Baris
          </NotmeButton>
          <NotmeButton
            data-testid="table-add-col"
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            leftIcon={<Plus className="h-3 w-3" aria-hidden="true" />}
            onClick={() => editor.chain().focus().addColumnAfter().run()}
          >
            Kolom
          </NotmeButton>
          <NotmeButton
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={() => editor.chain().focus().deleteRow().run()}
          >
            Hapus Baris
          </NotmeButton>
          <NotmeButton
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={() => editor.chain().focus().deleteColumn().run()}
          >
            Hapus Kolom
          </NotmeButton>
          <NotmeButton
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={() => editor.chain().focus().toggleHeaderRow().run()}
          >
            Header
          </NotmeButton>
          <NotmeButton
            variant="danger"
            size="sm"
            className="ml-auto h-6 px-2 text-xs"
            leftIcon={<Trash2 className="h-3 w-3" aria-hidden="true" />}
            onClick={() => editor.chain().focus().deleteTable().run()}
          >
            Hapus Tabel
          </NotmeButton>
        </div>
      )}

      <div className="relative">
        {/* Subtle Block Gutter Handle vertically centered on first line & flush to left gutter */}
        <div className="absolute -left-6 top-0 flex h-[25.5px] items-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 focus-within:opacity-100">
          <NotmeDropdown
            trigger={
              <NotmeButton
                variant="ghost"
                size="icon-sm"
                aria-label="Aksi blok"
                className="h-5 w-5 rounded-[5px] p-0 text-[var(--notme-text-muted)] opacity-0 focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100"
              >
                <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
              </NotmeButton>
            }
          >
            <NotmeDropdownItem
              icon={<ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />}
              onSelect={() => moveActiveBlock(-1)}
            >
              Geser blok ke atas
            </NotmeDropdownItem>
            <NotmeDropdownItem
              icon={<ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />}
              onSelect={() => moveActiveBlock(1)}
            >
              Geser blok ke bawah
            </NotmeDropdownItem>
            <NotmeDropdownSeparator />
            <NotmeDropdownItem
              danger
              icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
              onSelect={deleteActiveBlock}
            >
              Hapus blok
            </NotmeDropdownItem>
          </NotmeDropdown>
        </div>

        <EditorContent editor={editor} />
      </div>

      <div>
        {editor && (
          <FloatingToolbar
            editor={editor}
            onInsertWikiLink={() => editor.chain().focus().insertContent("[[").run()}
          />
        )}
      </div>

      <SlashCommandMenu
        open={trigger.kind === "slash"}
        position={trigger.position}
        items={slashItems}
        selectedIndex={selectedIndex}
        onSelect={(item: SlashCommandItem) => {
          if (!editor) return;
          item.run(editor, trigger.range, { pageTitle: page.title, onAction: onSlashAction });
          setTrigger(EMPTY_TRIGGER);
        }}
      />

      <WikiLinkMenu
        open={trigger.kind === "wikilink"}
        position={trigger.position}
        query={trigger.query}
        pages={wikiPages}
        selectedIndex={selectedIndex}
        onSelectPage={(p) => {
          if (editor) insertWikiLink(editor, p, trigger.range);
        }}
        onCreatePage={(title) => {
          if (editor) void createAndLinkPage(editor, title, trigger.range);
        }}
      />
    </div>
  );
}
