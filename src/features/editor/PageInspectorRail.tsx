import { Clock, Eye, FileText, Link2 } from "lucide-react";
import { NotmeButton } from "@/components/ui";
import type { BacklinkInfo, PageSummary } from "@/lib/tauri-api";
import { useCommandStore, useWorkspaceStore } from "@/stores";

export interface OutlineHeading {
  id: string;
  level: number;
  text: string;
  pos: number;
}

interface PageInspectorRailProps {
  pageTitle: string;
  plainText?: string;
  updatedAt?: string;
  headings: OutlineHeading[];
  backlinks: BacklinkInfo[];
  allPages: PageSummary[];
  onJumpToHeading: (pos: number) => void;
  onLinkUnlinkedMention?: (sourcePage: PageSummary) => void;
}

export function PageInspectorRail({
  pageTitle,
  plainText = "",
  updatedAt,
  headings,
  backlinks,
  allPages,
  onJumpToHeading,
  onLinkUnlinkedMention,
}: PageInspectorRailProps) {
  const openPageInTab = useWorkspaceStore((s) => s.openPageInTab);
  const setPeekPageId = useCommandStore((s) => s.setPeekPageId);
  const backlinkPageIds = new Set(backlinks.map((b) => b.sourcePageId));

  const trimmed = plainText.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  const charCount = plainText.length;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 200));

  const unlinkedMentions = allPages.filter(
    (p) =>
      p.title !== pageTitle &&
      !backlinkPageIds.has(p.id) &&
      p.title.toLowerCase().includes(pageTitle.split(" ")[0]?.toLowerCase() ?? "")
  );

  return (
    <aside className="hidden w-[250px] shrink-0 flex-col gap-6 border-l border-[var(--notme-border)] bg-[var(--notme-bg-app)] px-5 py-10 lg:flex">
      {/* Document Info (Word Count, Reading Time — AFFiNE Doc Info) */}
      <div
        data-testid="doc-info-panel"
        className="border-b border-[var(--notme-border)] pb-4"
      >
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>INFO DOKUMEN</span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-left">
          <div>
            <div data-testid="doc-word-count" className="text-sm font-semibold text-[var(--notme-text-primary)]">
              {wordCount}
            </div>
            <div className="text-[11px] text-[var(--notme-text-muted)]">Kata</div>
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--notme-text-primary)]">{charCount}</div>
            <div className="text-[11px] text-[var(--notme-text-muted)]">Karakter</div>
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--notme-text-primary)]">
              {readingMinutes} mnt
            </div>
            <div className="text-[11px] text-[var(--notme-text-muted)]">Baca</div>
          </div>
        </div>
        {updatedAt && (
          <div className="mt-2 text-[11px] text-[var(--notme-text-muted)]">
            Diperbarui {updatedAt.slice(0, 10)}
          </div>
        )}
      </div>

      {/* Document Outline */}
      <div data-testid="document-outline">
        <div className="pb-2 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
          OUTLINE
        </div>
        {headings.length === 0 ? (
          <div className="text-xs text-[var(--notme-text-muted)]">
            Tambahkan Heading 1–3 untuk membuat daftar isi otomatis.
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {headings.map((h) => (
              <NotmeButton
                key={h.id}
                variant="ghost"
                size="sm"
                className="h-7 justify-start px-1.5 text-left text-[13px] font-normal text-[var(--notme-text-secondary)] hover:text-[var(--notme-accent-text)]"
                style={{ paddingLeft: `${(h.level - 1) * 10 + 6}px` }}
                onClick={() => onJumpToHeading(h.pos)}
              >
                <span className="truncate">{h.text || "Untitled"}</span>
              </NotmeButton>
            ))}
          </div>
        )}
      </div>

      {/* Backlinks Panel */}
      <div data-testid="backlinks-panel">
        <div className="flex items-center gap-1.5 pb-2.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>BACKLINKS ({backlinks.length})</span>
        </div>

        {backlinks.length === 0 ? (
          <div className="text-xs text-[var(--notme-text-muted)]">
            Ketik [[{pageTitle}]] di halaman lain untuk membuat backlink.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {backlinks.map((b) => (
              <div
                key={b.linkId}
                className="flex items-start justify-between gap-1 rounded-[10px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-2.5"
              >
                <NotmeButton
                  variant="ghost"
                  className="h-auto flex-1 flex-col items-start justify-start gap-0.5 p-0.5 text-left"
                  onClick={() => openPageInTab(b.sourcePageId, b.sourceTitle)}
                >
                  <span className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--notme-accent-text)]">
                    <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{b.sourceTitle}</span>
                  </span>
                  <span className="text-xs font-normal text-[var(--notme-text-muted)]">
                    Menautkan ke [[{b.linkText || pageTitle}]]
                  </span>
                </NotmeButton>
                <NotmeButton
                  data-testid={`peek-backlink-${b.sourcePageId}`}
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Pratinjau ${b.sourceTitle}`}
                  onClick={() => setPeekPageId(b.sourcePageId)}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                </NotmeButton>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Unlinked Mentions */}
      {unlinkedMentions.length > 0 && (
        <div>
          <div className="pb-2 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
            UNLINKED MENTIONS ({unlinkedMentions.length})
          </div>
          <div className="flex flex-col gap-2">
            {unlinkedMentions.slice(0, 3).map((m) => (
              <div
                key={m.id}
                className="rounded-[10px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-2.5 text-xs"
              >
                <div className="mb-1.5 flex items-center gap-1.5 font-medium text-[var(--notme-text-primary)]">
                  <FileText className="h-3.5 w-3.5 text-[var(--notme-text-muted)]" aria-hidden="true" />
                  <span className="truncate">{m.title}</span>
                </div>
                {onLinkUnlinkedMention && (
                  <NotmeButton
                    variant="secondary"
                    size="sm"
                    leftIcon={<Link2 className="h-3 w-3" aria-hidden="true" />}
                    onClick={() => onLinkUnlinkedMention(m)}
                  >
                    Tautkan
                  </NotmeButton>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
