import { BarChart2, Code2, Eye, EyeOff, FileText, GitBranch, Plus, Search, Sparkles } from "lucide-react";
import { NotmeBadge, NotmeButton } from "@/components/ui";
import {
  getOptionTone,
  getToneStyle,
  type DatabaseViewConfig,
  type ParsedRow,
  type PropertyDef,
} from "../databaseEngine";

interface GalleryViewProps {
  properties: PropertyDef[];
  hiddenProps?: string[];
  rows: ParsedRow[];
  config: DatabaseViewConfig;
  onUpdateConfig: (patch: Partial<DatabaseViewConfig>) => void;
  onAddRow: () => void;
  onOpenRow: (row: ParsedRow) => void;
}

const COVER_PALETTES = [
  { bg: "var(--notme-accent-soft)", fg: "var(--notme-accent-text)", Icon: Code2 },
  { bg: "var(--notme-warning-bg)", fg: "var(--notme-warning-text)", Icon: Search },
  { bg: "var(--notme-success-bg)", fg: "var(--notme-success-text)", Icon: BarChart2 },
  { bg: "var(--notme-bg-subtle)", fg: "var(--notme-text-secondary)", Icon: FileText },
  {
    bg: "color-mix(in srgb, var(--notme-accent) 16%, var(--notme-bg-elevated))",
    fg: "var(--notme-accent-text)",
    Icon: GitBranch,
  },
  { bg: "var(--notme-danger-bg)", fg: "var(--notme-danger-text)", Icon: Sparkles },
];

export function GalleryView({
  properties,
  hiddenProps = [],
  rows,
  config,
  onUpdateConfig,
  onAddRow,
  onOpenRow,
}: GalleryViewProps) {
  const statusProp = properties.find((p) => p.id === "status") ?? properties.find((p) => p.type === "select");
  const size = config.gallerySize ?? "md";
  const showCover = config.galleryShowCover !== false;

  const gridClass =
    size === "sm"
      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
      : size === "lg"
        ? "grid-cols-1 lg:grid-cols-2"
        : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

  const extraProps = properties.filter(
    (p) =>
      p.id !== "title" &&
      p.id !== statusProp?.id &&
      p.id !== "dueDate" &&
      !hiddenProps.includes(p.id) &&
      p.type !== "formula" &&
      p.type !== "rollup"
  );

  return (
    <div data-testid="db-view-gallery" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--notme-text-muted)]">
        <div className="flex items-center gap-1">
          <span>Ukuran kartu:</span>
          {(["sm", "md", "lg"] as const).map((s) => (
            <NotmeButton
              key={s}
              data-testid={`gallery-size-${s}`}
              variant={size === s ? "subtle" : "secondary"}
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={() => onUpdateConfig({ gallerySize: s })}
            >
              {s === "sm" ? "Kecil" : s === "md" ? "Sedang" : "Besar"}
            </NotmeButton>
          ))}
        </div>

        <NotmeButton
          data-testid="gallery-cover-toggle"
          variant={showCover ? "subtle" : "secondary"}
          size="sm"
          className="h-6 px-2.5 text-xs"
          leftIcon={showCover ? <Eye className="h-3.5 w-3.5" aria-hidden="true" /> : <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}
          onClick={() => onUpdateConfig({ galleryShowCover: !showCover })}
        >
          {showCover ? "Sampul Aktif" : "Mode Ringkas"}
        </NotmeButton>
      </div>

      <div className={`grid gap-4 ${gridClass}`}>
        {rows.map((row, idx) => {
          const palette = COVER_PALETTES[idx % COVER_PALETTES.length];
          const CoverIcon = palette.Icon;
          const customCover = String(row.values._cover ?? "");
          const status = statusProp ? String(row.values[statusProp.id] ?? "") : "";
          const st = getToneStyle(getOptionTone(statusProp, status));
          const notes = String(row.values._notes ?? "");

          return (
            <div
              key={row.id}
              data-testid="gallery-card"
              onClick={() => onOpenRow(row)}
              className="cursor-pointer overflow-hidden rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] transition-shadow hover:border-[var(--notme-accent-border)] hover:shadow-[var(--notme-shadow-sm)]"
            >
              {showCover && (
                <div
                  className="flex h-28 items-center justify-center border-b border-[var(--notme-border)]/50"
                  style={
                    customCover
                      ? { backgroundImage: customCover }
                      : { backgroundColor: palette.bg, color: palette.fg }
                  }
                >
                  {!customCover && <CoverIcon className="h-8 w-8 opacity-85" aria-hidden="true" />}
                </div>
              )}
              <div className="p-3.5">
                <div className="font-semibold text-[var(--notme-text-primary)]">
                  {String(row.values.title ?? "Untitled")}
                </div>
                {notes && (
                  <p className="m-0 mt-1 line-clamp-2 text-xs text-[var(--notme-text-muted)]">
                    {notes}
                  </p>
                )}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  {status ? (
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium"
                      style={{ backgroundColor: st.bg, color: st.color }}
                    >
                      {status}
                    </span>
                  ) : (
                    <span />
                  )}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {extraProps.slice(0, 2).map((ep) => {
                      const v = row.values[ep.id];
                      return v !== undefined && v !== null && v !== "" ? (
                        <NotmeBadge key={ep.id} variant="neutral">
                          {ep.type === "scale" ? `${String(v)}/5` : String(v)}
                        </NotmeBadge>
                      ) : null;
                    })}
                    {row.values.dueDate ? (
                      <span className="text-xs text-[var(--notme-text-muted)]">
                        {String(row.values.dueDate)}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        <NotmeButton
          data-testid="gallery-add-card"
          variant="secondary"
          className="h-full min-h-[140px] flex-col gap-1.5 rounded-[12px] border-dashed text-[var(--notme-text-muted)]"
          onClick={onAddRow}
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          <span>Tambah Kartu</span>
        </NotmeButton>
      </div>
    </div>
  );
}
