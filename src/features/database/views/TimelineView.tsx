import { useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { NotmeButton } from "@/components/ui";
import {
  getOptionTone,
  getToneStyle,
  type DatabaseViewConfig,
  type ParsedRow,
  type PropertyDef,
} from "../databaseEngine";

interface TimelineViewProps {
  properties: PropertyDef[];
  rows: ParsedRow[];
  config: DatabaseViewConfig;
  onUpdateConfig: (patch: Partial<DatabaseViewConfig>) => void;
  onUpdateRowValues: (rowId: string, patch: Record<string, unknown>) => void;
  onAddRow: () => void;
  onOpenRow: (row: ParsedRow) => void;
}

export function TimelineView({
  properties,
  rows,
  config,
  onUpdateConfig,
  onUpdateRowValues,
  onAddRow,
  onOpenRow,
}: TimelineViewProps) {
  const [anchorDate, setAnchorDate] = useState<Date>(() => startOfMonth(new Date()));
  const scale = config.timelineScale ?? "month";
  const statusProp =
    properties.find((p) => p.id === "status") ?? properties.find((p) => p.type === "select");

  const windowStart = useMemo(() => {
    if (scale === "week") return startOfWeek(anchorDate, { weekStartsOn: 1 });
    return startOfMonth(anchorDate);
  }, [anchorDate, scale]);

  const totalDays = scale === "week" ? 7 : scale === "quarter" ? 90 : 31;

  const markers = useMemo(() => {
    const step = scale === "week" ? 1 : scale === "quarter" ? 18 : 7;
    const list: string[] = [];
    for (let i = 0; i < totalDays; i += step) {
      list.push(format(addDays(windowStart, i), "d MMM", { locale: idLocale }));
    }
    return list;
  }, [windowStart, totalDays, scale]);

  const today = new Date();
  const todayOffsetDays = differenceInCalendarDays(today, windowStart);
  const todayVisible = todayOffsetDays >= 0 && todayOffsetDays <= totalDays;
  const todayOffsetPct = (todayOffsetDays / totalDays) * 100;

  const shiftRowDates = (row: ParsedRow, deltaDays: number) => {
    const startRaw = String(row.values.startDate ?? row.values.dueDate ?? format(today, "yyyy-MM-dd"));
    const endRaw = String(row.values.dueDate ?? startRaw);
    const s = parseISO(startRaw);
    const e = parseISO(endRaw);
    const patch: Record<string, unknown> = {};
    if (!Number.isNaN(s.getTime())) {
      patch.startDate = format(addDays(s, deltaDays), "yyyy-MM-dd");
    }
    if (!Number.isNaN(e.getTime())) {
      patch.dueDate = format(addDays(e, deltaDays), "yyyy-MM-dd");
    }
    if (Object.keys(patch).length > 0) {
      onUpdateRowValues(row.id, patch);
    }
  };

  return (
    <div data-testid="db-view-timeline" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {(["week", "month", "quarter"] as const).map((sc) => (
            <NotmeButton
              key={sc}
              data-testid={`timeline-scale-${sc}`}
              variant={scale === sc ? "subtle" : "secondary"}
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => onUpdateConfig({ timelineScale: sc })}
            >
              {sc === "week" ? "Minggu" : sc === "month" ? "Bulan" : "Kuartal"}
            </NotmeButton>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <NotmeButton
            variant="secondary"
            size="icon-sm"
            aria-label="Periode sebelumnya"
            onClick={() =>
              setAnchorDate((d) =>
                scale === "week" ? addDays(d, -7) : subMonths(d, 1)
              )
            }
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </NotmeButton>
          <span className="min-w-[125px] text-center text-sm font-semibold text-[var(--notme-text-primary)]">
            {format(windowStart, "MMMM yyyy", { locale: idLocale })}
          </span>
          <NotmeButton
            variant="secondary"
            size="icon-sm"
            aria-label="Periode berikutnya"
            onClick={() =>
              setAnchorDate((d) =>
                scale === "week" ? addDays(d, 7) : addMonths(d, 1)
              )
            }
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </NotmeButton>
          <NotmeButton
            variant="secondary"
            size="sm"
            onClick={() => setAnchorDate(startOfMonth(new Date()))}
          >
            Hari ini
          </NotmeButton>
        </div>
      </div>

      <div className="relative overflow-x-auto rounded-[10px] border border-[var(--notme-border)]">
        <div className="min-w-[780px]">
          <div className="flex h-9 items-center border-b border-[var(--notme-border)] bg-[var(--notme-bg-sidebar)]">
            <div className="w-[210px] shrink-0 px-3 text-xs font-semibold text-[var(--notme-text-muted)]">
              ITEM ({rows.length})
            </div>
            <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${markers.length}, minmax(0, 1fr))` }}>
              {markers.map((m) => (
                <div
                  key={m}
                  className="border-l border-[var(--notme-border)] px-2 text-xs font-semibold text-[var(--notme-text-muted)]"
                >
                  {m}
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            {rows.map((row) => {
              const startStr = String(
                row.values.startDate ?? row.values.dueDate ?? format(windowStart, "yyyy-MM-dd")
              );
              const endStr = String(row.values.dueDate ?? startStr);
              const startDate = parseISO(startStr);
              const endDate = parseISO(endStr);

              const startOffset = Number.isNaN(startDate.getTime())
                ? 0
                : differenceInCalendarDays(startDate, windowStart);
              const spanDays = Number.isNaN(endDate.getTime())
                ? 4
                : Math.max(1, differenceInCalendarDays(endDate, startDate) + 1);

              const clampedLeftDays = Math.max(0, Math.min(totalDays - 1, startOffset));
              const leftPct = (clampedLeftDays / totalDays) * 100;
              const widthPct = Math.min(100 - leftPct, Math.max(8, (spanDays / totalDays) * 100));
              const status = statusProp ? String(row.values[statusProp.id] ?? "") : "";
              const st = getToneStyle(getOptionTone(statusProp, status));

              return (
                <div
                  key={row.id}
                  className="group flex h-12 items-center border-b border-[var(--notme-border)] hover:bg-[var(--notme-bg-subtle)]"
                >
                  <div className="flex w-[210px] shrink-0 items-center justify-between gap-1 px-3">
                    <NotmeButton
                      variant="ghost"
                      size="sm"
                      className="h-7 min-w-0 flex-1 justify-start px-1 text-left font-medium hover:bg-transparent"
                      onClick={() => onOpenRow(row)}
                    >
                      <span className="truncate">{String(row.values.title ?? "Untitled")}</span>
                    </NotmeButton>
                    <div className="flex shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-within:opacity-100">
                      <NotmeButton
                        variant="ghost"
                        size="icon-sm"
                        className="h-5 w-5"
                        aria-label="Geser mundur 1 hari"
                        onClick={() => shiftRowDates(row, -1)}
                      >
                        <ChevronLeft className="h-3 w-3" aria-hidden="true" />
                      </NotmeButton>
                      <NotmeButton
                        variant="ghost"
                        size="icon-sm"
                        className="h-5 w-5"
                        aria-label="Geser maju 1 hari"
                        onClick={() => shiftRowDates(row, 1)}
                      >
                        <ChevronRight className="h-3 w-3" aria-hidden="true" />
                      </NotmeButton>
                    </div>
                  </div>

                  <div className="relative h-full flex-1">
                    <NotmeButton
                      variant="ghost"
                      size="sm"
                      className="absolute top-2.5 flex h-7 justify-start overflow-hidden rounded-[8px] border border-black/10 px-2.5 text-xs font-medium whitespace-nowrap"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        backgroundColor: st.bg,
                        color: st.color,
                      }}
                      onClick={() => onOpenRow(row)}
                    >
                      <span className="truncate">{String(row.values.title ?? "Untitled")}</span>
                    </NotmeButton>
                  </div>
                </div>
              );
            })}

            {todayVisible && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 top-0 w-0.5 bg-[var(--notme-accent)]"
                style={{ left: `calc(210px + (100% - 210px) * ${todayOffsetPct / 100})` }}
              />
            )}
          </div>
        </div>
      </div>

      <NotmeButton
        variant="ghost"
        size="sm"
        className="w-fit text-[var(--notme-text-muted)]"
        leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
        onClick={onAddRow}
      >
        Tambah ke Timeline
      </NotmeButton>
    </div>
  );
}
