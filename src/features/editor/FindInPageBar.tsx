import { useEffect, useMemo, useState } from "react";
import type { Editor } from "@tiptap/react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { NotmeBadge, NotmeButton, NotmeInput } from "@/components/ui";

interface FindInPageBarProps {
  open: boolean;
  onClose: () => void;
  editor: Editor | null;
}

export function FindInPageBar({ open, onClose, editor }: FindInPageBarProps) {
  const [query, setQuery] = useState("");
  const [matchIndex, setMatchIndex] = useState(0);

  const matches = useMemo(() => {
    if (!open || !editor || !query.trim()) return [];
    const needle = query.trim().toLowerCase();
    const positions: { from: number; to: number }[] = [];
    editor.state.doc.descendants((node, pos) => {
      if (!node.isText || !node.text) return;
      const lower = node.text.toLowerCase();
      let idx = lower.indexOf(needle);
      while (idx !== -1) {
        positions.push({ from: pos + idx, to: pos + idx + needle.length });
        idx = lower.indexOf(needle, idx + needle.length);
      }
    });
    return positions;
  }, [open, editor, query]);

  useEffect(() => {
    setMatchIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open || !editor || matches.length === 0) return;
    const clamped = ((matchIndex % matches.length) + matches.length) % matches.length;
    const hit = matches[clamped];
    editor.chain().setTextSelection(hit).scrollIntoView().run();
  }, [open, editor, matches, matchIndex]);

  if (!open) return null;

  const stepMatch = (delta: number) => {
    if (matches.length === 0) return;
    setMatchIndex((prev) => (prev + delta + matches.length) % matches.length);
  };

  return (
    <div
      data-testid="find-in-page-bar"
      className="sticky top-3 z-30 ml-auto mb-3 flex w-fit items-center gap-1.5 rounded-[12px] border border-[var(--notme-border-strong)] bg-[var(--notme-bg-elevated)] px-2.5 py-1.5 shadow-[var(--notme-shadow-md)]"
    >
      <NotmeInput
        data-testid="find-in-page-input"
        inputSize="sm"
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "Enter") {
            e.preventDefault();
            stepMatch(e.shiftKey ? -1 : 1);
          }
        }}
        placeholder="Cari dalam dokumen..."
        leftIcon={<Search className="h-3.5 w-3.5" aria-hidden="true" />}
        className="w-48"
      />
      <NotmeBadge variant="neutral" data-testid="find-in-page-count">
        {matches.length === 0 ? "0/0" : `${(matchIndex % matches.length) + 1}/${matches.length}`}
      </NotmeBadge>
      <NotmeButton
        variant="ghost"
        size="icon-sm"
        aria-label="Hasil sebelumnya"
        disabled={matches.length === 0}
        onClick={() => stepMatch(-1)}
      >
        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
      </NotmeButton>
      <NotmeButton
        variant="ghost"
        size="icon-sm"
        aria-label="Hasil berikutnya"
        disabled={matches.length === 0}
        onClick={() => stepMatch(1)}
      >
        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
      </NotmeButton>
      <NotmeButton
        variant="ghost"
        size="icon-sm"
        aria-label="Tutup pencarian dokumen"
        onClick={onClose}
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </NotmeButton>
    </div>
  );
}
