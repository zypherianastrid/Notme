import { useEffect, useMemo, useRef, useState } from "react";
import Placeholder from "@tiptap/extension-placeholder";
import Table from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TableRow from "@tiptap/extension-table-row";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import { EditorContent, useEditor, type Editor, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { ArrowDown, ArrowUp, GripVertical, Plus, Table2, Trash2 } from "lucide-react";
import {
  NotmeButton,
  NotmeDropdown,
  NotmeDropdownItem,
  NotmeDropdownSeparator,
  notmeToast,
} from "@/components/ui";
import { tauriApi, type Page, type PageSummary, type SyncLinkTarget } from "@/lib/tauri-api";
import { useWorkspaceStore } from "@/stores";
import { ActionButtonNode } from "./extensions/ActionButtonNode";
import { BookmarkNode } from "./extensions/BookmarkNode";
import { CalloutNode } from "./extensions/CalloutNode";
import { CodeBlockNode } from "./extensions/CodeBlockNode";
import { ColumnsNode } from "./extensions/ColumnsNode";
import { EmbedNode } from "./extensions/EmbedNode";
import { MathNode } from "./extensions/MathNode";
import { MermaidNode } from "./extensions/MermaidNode";
import { TableOfContentsNode } from "./extensions/TableOfContentsNode";
import { TextColorMark } from "./extensions/TextColorMark";
import { ToggleNode } from "./extensions/ToggleNode";
import { WikiLinkNode } from "./extensions/WikiLinkNode";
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

function parseInitialContent(page: Page): JSONContent {
  if (page.contentJson && page.contentJson !== "{}") {
    try {
      const parsed = JSON.parse(page.contentJson) as JSONContent;
      if (parsed && parsed.type === "doc") {
        return parsed;
      }
    } catch {
      // Fallback to plainText below
    }
  }
  return {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: page.plainText ? [{ type: "text", text: page.plainText }] : [],
      },
    ],
  };
}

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

function extractWikiLinks(doc: JSONContent): SyncLinkTarget[] {
  const found: SyncLinkTarget[] = [];
  const walk = (node: JSONContent) => {
    if (node.type === "wikiLink" && node.attrs?.pageId) {
      found.push({
        targetPageId: String(node.attrs.pageId),
        sourceBlockId: null,
        linkText: String(node.attrs.title ?? ""),
      });
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) walk(child);
    }
  };
  walk(doc);
  return found;
}

function extractTopLevelBlocks(editor: Editor) {
  const blocks: {
    blockType: string;
    contentJson: string;
    plainText: string;
    sortOrder: number;
  }[] = [];

  editor.state.doc.forEach((child, _offset, index) => {
    blocks.push({
      blockType: child.type.name,
      contentJson: JSON.stringify(child.toJSON()),
      plainText: child.textContent,
      sortOrder: index,
    });
  });
  return blocks;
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
    upsertPageSummary({
      id: created.id,
      workspaceId: created.workspaceId,
      parentId: created.parentId,
      title: created.title,
      icon: created.icon,
      isFavorite: created.isFavorite,
      isTrashed: created.isTrashed,
      trashedAt: created.trashedAt,
      sortOrder: created.sortOrder,
      updatedAt: created.updatedAt,
    });
    insertWikiLink(
      editorInstance,
      {
        id: created.id,
        workspaceId: created.workspaceId,
        parentId: created.parentId,
        title: created.title,
        icon: created.icon,
        isFavorite: created.isFavorite,
        isTrashed: created.isTrashed,
        trashedAt: created.trashedAt,
        sortOrder: created.sortOrder,
        updatedAt: created.updatedAt,
      },
      range
    );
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
      content: parseInitialContent(page),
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

        onSaveStatusChange("saving");
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(async () => {
          // [OPTIMASI-#7] Guard try/catch/finally agar kegagalan simpan tidak membuat indikator saving menggantung
          try {
            const docJson = ed.getJSON();
            const contentJson = JSON.stringify(docJson);
            const plainText = ed.getText();
            const blocks = extractTopLevelBlocks(ed);
            const linkTargets = extractWikiLinks(docJson);

            await tauriApi.updatePage({
              id: page.id,
              contentJson,
              plainText,
            });
            await tauriApi.replacePageBlocks(page.id, blocks);
            await tauriApi.syncPageLinks(page.workspaceId, page.id, linkTargets);
            onSaveStatusChange("saved");
            onSaved?.();
          } catch (err) {
            onSaveStatusChange("saved");
            notmeToast.error({
              title: "Gagal menyimpan otomatis",
              description: err instanceof Error ? err.message : "Periksa izin penyimpanan lokal.",
            });
          }
        }, 350);
      },
    },
    [page.id]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      onEditorReady?.(null);
    };
  }, [onEditorReady]);

  const moveActiveBlock = (direction: -1 | 1) => {
    if (!editor) return;
    const { state } = editor;
    const { $from } = state.selection;
    if ($from.depth < 1) return;
    const index = $from.index(0);
    const doc = state.doc;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= doc.childCount) return;

    const json = editor.getJSON();
    if (!json.content) return;
    const nextContent = [...json.content];
    const [moved] = nextContent.splice(index, 1);
    nextContent.splice(targetIndex, 0, moved);
    editor.commands.setContent({ ...json, content: nextContent }, true);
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
        <div className="absolute -left-6 top-0 flex h-[25.5px] items-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
          <NotmeDropdown
            trigger={
              <span
                role="button"
                tabIndex={0}
                aria-label="Aksi blok"
                className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-[5px] text-[var(--notme-text-muted)] hover:bg-[var(--notme-border)]/50"
              >
                <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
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
