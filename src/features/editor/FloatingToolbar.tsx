import { BubbleMenu, type Editor } from "@tiptap/react";
import { motion } from "framer-motion";
import { Bold, ChevronDown, Code, Italic, Link2, Palette, Strikethrough } from "lucide-react";
import {
  NotmeButton,
  NotmeDropdown,
  NotmeDropdownItem,
} from "@/components/ui";
import { popoverVariants } from "@/lib/motion";

interface FloatingToolbarProps {
  editor: Editor;
  onInsertWikiLink?: () => void;
}

export function FloatingToolbar({ editor, onInsertWikiLink }: FloatingToolbarProps) {
  return (
    <BubbleMenu
      editor={editor}
      tippyOptions={{ duration: 150, placement: "top", zIndex: 40 }}
      shouldShow={({ state }) => !state.selection.empty && !editor.isActive("codeBlock")}
    >
      <motion.div
        data-testid="floating-toolbar"
        variants={popoverVariants}
        initial="hidden"
        animate="visible"
        className="flex items-center gap-0.5 rounded-[10px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-1 shadow-[var(--notme-shadow-md)]"
      >
        <NotmeButton
          variant={editor.isActive("bold") ? "subtle" : "ghost"}
          size="icon-sm"
          aria-label="Bold"
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="h-3.5 w-3.5" aria-hidden="true" />
        </NotmeButton>

        <NotmeButton
          variant={editor.isActive("italic") ? "subtle" : "ghost"}
          size="icon-sm"
          aria-label="Italic"
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-3.5 w-3.5" aria-hidden="true" />
        </NotmeButton>

        <NotmeButton
          variant={editor.isActive("strike") ? "subtle" : "ghost"}
          size="icon-sm"
          aria-label="Strikethrough"
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="h-3.5 w-3.5" aria-hidden="true" />
        </NotmeButton>

        <NotmeButton
          variant={editor.isActive("code") ? "subtle" : "ghost"}
          size="icon-sm"
          aria-label="Inline Code"
          onClick={() => editor.chain().focus().toggleCode().run()}
        >
          <Code className="h-3.5 w-3.5" aria-hidden="true" />
        </NotmeButton>

        {onInsertWikiLink && (
          <NotmeButton
            variant="ghost"
            size="icon-sm"
            aria-label="Tautkan Halaman"
            onClick={onInsertWikiLink}
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
        )}

        <span className="mx-1 h-4 w-px bg-[var(--notme-border)]" aria-hidden="true" />

        <NotmeDropdown
          trigger={
            <NotmeButton
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-[var(--notme-accent-text)]"
              rightIcon={<ChevronDown className="h-3 w-3" aria-hidden="true" />}
            >
              Teks
            </NotmeButton>
          }
        >
          <NotmeDropdownItem onSelect={() => editor.chain().focus().setParagraph().run()}>
            Paragraf
          </NotmeDropdownItem>
          <NotmeDropdownItem onSelect={() => editor.chain().focus().setHeading({ level: 1 }).run()}>
            Heading 1
          </NotmeDropdownItem>
          <NotmeDropdownItem onSelect={() => editor.chain().focus().setHeading({ level: 2 }).run()}>
            Heading 2
          </NotmeDropdownItem>
          <NotmeDropdownItem onSelect={() => editor.chain().focus().toggleBulletList().run()}>
            Bullet List
          </NotmeDropdownItem>
          <NotmeDropdownItem onSelect={() => editor.chain().focus().toggleTaskList().run()}>
            To-do List
          </NotmeDropdownItem>
          <NotmeDropdownItem onSelect={() => editor.chain().focus().toggleBlockquote().run()}>
            Quote
          </NotmeDropdownItem>
        </NotmeDropdown>

        <NotmeDropdown
          trigger={
            <NotmeButton
              variant="ghost"
              size="icon-sm"
              aria-label="Warna Teks & Sorotan"
            >
              <Palette className="h-3.5 w-3.5" aria-hidden="true" />
            </NotmeButton>
          }
        >
          <NotmeDropdownItem onSelect={() => editor.chain().focus().setTextColor("#DC2626").run()}>
            Teks Merah
          </NotmeDropdownItem>
          <NotmeDropdownItem onSelect={() => editor.chain().focus().setTextColor("#2563EB").run()}>
            Teks Biru
          </NotmeDropdownItem>
          <NotmeDropdownItem onSelect={() => editor.chain().focus().setTextColor("#16A34A").run()}>
            Teks Hijau
          </NotmeDropdownItem>
          <NotmeDropdownItem onSelect={() => editor.chain().focus().setTextColor("#D97706").run()}>
            Teks Oranye
          </NotmeDropdownItem>
          <NotmeDropdownItem onSelect={() => editor.chain().focus().setHighlightColor("rgba(250, 204, 21, 0.35)").run()}>
            Sorot Kuning
          </NotmeDropdownItem>
          <NotmeDropdownItem onSelect={() => editor.chain().focus().setHighlightColor("rgba(96, 165, 250, 0.25)").run()}>
            Sorot Biru
          </NotmeDropdownItem>
          <NotmeDropdownItem onSelect={() => editor.chain().focus().clearTextColors().run()}>
            Reset Warna
          </NotmeDropdownItem>
        </NotmeDropdown>
      </motion.div>
    </BubbleMenu>
  );
}
