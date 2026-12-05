import { AnimatePresence, motion } from "framer-motion";
import { FileText, Plus } from "lucide-react";
import { NotmeButton, NotmeScrollArea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { popoverVariants } from "@/lib/motion";
import type { PageSummary } from "@/lib/tauri-api";

interface WikiLinkMenuProps {
  open: boolean;
  position: { top: number; left: number };
  query: string;
  pages: PageSummary[];
  selectedIndex: number;
  onSelectPage: (page: PageSummary) => void;
  onCreatePage: (title: string) => void;
}

export function WikiLinkMenu({
  open,
  position,
  query,
  pages,
  selectedIndex,
  onSelectPage,
  onCreatePage,
}: WikiLinkMenuProps) {
  const cleanQuery = query.trim();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-testid="wikilink-menu"
          variants={popoverVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          style={{ top: position.top, left: position.left }}
          className="fixed z-[45] w-[260px] overflow-hidden rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-1.5 shadow-[var(--notme-shadow-md)]"
        >
          <div className="px-2.5 pb-1 pt-1 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
            TAUTKAN HALAMAN
          </div>
          <NotmeScrollArea viewportClassName="max-h-[240px]">
            <div className="flex flex-col gap-0.5">
              {pages.map((p, idx) => (
                <NotmeButton
                  key={p.id}
                  variant={idx === selectedIndex ? "subtle" : "ghost"}
                  size="sm"
                  className={cn(
                    "h-8 w-full justify-start px-2.5 font-normal",
                    idx === selectedIndex &&
                      "bg-[var(--notme-accent-soft)] font-medium text-[var(--notme-accent-text)]"
                  )}
                  leftIcon={<FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelectPage(p);
                  }}
                >
                  <span className="truncate">{p.title}</span>
                </NotmeButton>
              ))}

              {cleanQuery.length > 0 && (
                <NotmeButton
                  variant={pages.length === 0 ? "subtle" : "ghost"}
                  size="sm"
                  className="h-8 w-full justify-start px-2.5 font-medium text-[var(--notme-accent-text)]"
                  leftIcon={<Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onCreatePage(cleanQuery);
                  }}
                >
                  <span className="truncate">Buat "{cleanQuery}"</span>
                </NotmeButton>
              )}
            </div>
          </NotmeScrollArea>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
