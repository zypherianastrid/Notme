import { Eye, FileText, FolderKanban, Sparkles, Star } from "lucide-react";
import { NotmeBadge, NotmeButton, NotmeScrollArea } from "@/components/ui";
import { getLocalDateString, isoToLocalDateString } from "@/lib/date";
import { useCommandStore, useWorkspaceStore, type CollectionFilter } from "@/stores";

const COLLECTION_TABS: { id: CollectionFilter; label: string }[] = [
  { id: "favorites", label: "Favorit" },
  { id: "today", label: "Diubah Hari Ini" },
  { id: "journal", label: "Jurnal Harian" },
  { id: "all", label: "Semua Halaman" },
];

export function CollectionsView({ filter = "favorites" }: { filter?: CollectionFilter }) {
  const { pages, openPageInTab, openSpecialTab } = useWorkspaceStore();
  const { setPeekPageId } = useCommandStore();

  const todayPrefix = getLocalDateString();
  const filtered = pages.filter((p) => {
    if (filter === "favorites") return p.isFavorite;
    if (filter === "today") return isoToLocalDateString(p.updatedAt) === todayPrefix;
    if (filter === "journal") {
      return /^\d{4}-\d{2}-\d{2}$/.test(p.title.trim()) || p.icon === "calendar" || p.icon === "📅";
    }
    return true;
  });

  return (
    <NotmeScrollArea className="h-full flex-1 bg-[var(--notme-bg-app)]">
      <div data-testid="collections-view" className="mx-auto max-w-[820px] px-14 py-10">
        <div className="mb-2 flex items-center gap-2">
          <FolderKanban className="h-5 w-5 text-[var(--notme-accent)]" aria-hidden="true" />
          <h1 className="m-0 text-[28px] font-semibold tracking-tight text-[var(--notme-text-primary)]">
            Smart Collections
          </h1>
        </div>
        <p className="mb-5 text-sm text-[var(--notme-text-muted)]">
          Kumpulan dinamis halaman lokal berdasarkan aturan favorit, aktivitas hari ini, dan jurnal harian.
        </p>

        <div className="mb-6 flex flex-wrap gap-1.5">
          {COLLECTION_TABS.map((tab) => (
            <NotmeButton
              key={tab.id}
              data-testid={`collection-filter-${tab.id}`}
              variant={filter === tab.id ? "subtle" : "secondary"}
              size="sm"
              onClick={() => openSpecialTab("collection", tab.label, tab.id)}
            >
              {tab.label}
            </NotmeButton>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--notme-border-strong)] bg-[var(--notme-bg-subtle)] p-10 text-center">
            <Sparkles className="mb-2 h-6 w-6 text-[var(--notme-text-muted)]" aria-hidden="true" />
            <div className="text-sm font-medium text-[var(--notme-text-primary)]">
              Belum ada halaman di koleksi ini
            </div>
            <div className="mt-1 text-xs text-[var(--notme-text-muted)]">
              Tandai halaman sebagai favorit atau buat Jurnal Harian dari sidebar.
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {filtered.map((p) => (
              <div
                key={p.id}
                data-testid="collection-page-row"
                className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] px-4 py-3"
              >
                <NotmeButton
                  variant="ghost"
                  className="h-auto flex-1 justify-start px-1 py-0 text-left"
                  leftIcon={
                    p.isFavorite ? (
                      <Star className="h-4 w-4 text-[var(--notme-accent)]" aria-hidden="true" />
                    ) : (
                      <FileText className="h-4 w-4 text-[var(--notme-text-muted)]" aria-hidden="true" />
                    )
                  }
                  onClick={() => openPageInTab(p.id, p.title)}
                >
                  <span className="truncate font-medium text-[var(--notme-text-primary)]">
                    {p.title}
                  </span>
                </NotmeButton>

                <NotmeBadge variant="neutral">{isoToLocalDateString(p.updatedAt)}</NotmeBadge>

                <NotmeButton
                  variant="secondary"
                  size="sm"
                  leftIcon={<Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => setPeekPageId(p.id)}
                >
                  Peek
                </NotmeButton>
              </div>
            ))}
          </div>
        )}
      </div>
    </NotmeScrollArea>
  );
}
