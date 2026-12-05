import { useMemo, useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { NotmeButton, NotmeSelect } from "@/components/ui";
import {
  getOptionTone,
  getToneStyle,
  type DatabaseViewConfig,
  type ParsedRow,
  type PropertyDef,
} from "../databaseEngine";

interface CalendarViewProps {
  properties: PropertyDef[];
  rows: ParsedRow[];
  config: DatabaseViewConfig;
  onUpdateConfig: (patch: Partial<DatabaseViewConfig>) => void;
  onAddRowOnDate: (dateStr: string) => void;
  onOpenRow: (row: ParsedRow) => void;
}

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export function CalendarView({
  properties,
  rows,
  config,
  onUpdateConfig,
  onAddRowOnDate,
  onOpenRow,
}: CalendarViewProps) {
  const [cursorMonth, setCursorMonth] = useState<Date>(() => startOfMonth(new Date()));
  const dateProps = properties.filter((p) => p.type === "date");
  const datePropId =
    config.calendarDateProp && properties.some((p) => p.id === config.calendarDateProp)
      ? config.calendarDateProp
      : dateProps[0]?.id ?? "dueDate";
  const statusProp = properties.find((p) => p.id === "status") ?? properties.find((p) => p.type === "select");
  const today = new Date();

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursorMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursorMonth]);

  return (
    <div data-testid="db-view-calendar" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-[var(--notme-text-muted)]">
          <CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tanggal berdasarkan:</span>
          <NotmeSelect
            value={datePropId}
            onValueChange={(v) => onUpdateConfig({ calendarDateProp: v })}
            options={
              dateProps.length > 0
                ? dateProps.map((d) => ({ value: d.id, label: d.name }))
                : [{ value: "dueDate", label: "Tenggat" }]
            }
            className="w-36"
          />
        </div>

        <div className="flex items-center gap-2">
          <NotmeButton
            variant="secondary"
            size="icon-sm"
            aria-label="Bulan sebelumnya"
            onClick={() => setCursorMonth((d) => subMonths(d, 1))}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </NotmeButton>
          <span className="min-w-[130px] text-center font-semibold text-[var(--notme-text-primary)]">
            {format(cursorMonth, "MMMM yyyy", { locale: idLocale })}
          </span>
          <NotmeButton
            variant="secondary"
            size="icon-sm"
            aria-label="Bulan berikutnya"
            onClick={() => setCursorMonth((d) => addMonths(d, 1))}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </NotmeButton>
          <NotmeButton
            variant="secondary"
            size="sm"
            onClick={() => setCursorMonth(startOfMonth(new Date()))}
          >
            Hari ini
          </NotmeButton>
        </div>
      </div>

      <div className="overflow-hidden rounded-[10px] border-b border-r border-[var(--notme-border)]">
        <div className="grid grid-cols-7">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="border-l border-t border-[var(--notme-border)] px-2.5 py-2 text-xs font-semibold text-[var(--notme-text-muted)]"
            >
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {days.map((day) => {
            const inMonth = isSameMonth(day, cursorMonth);
            const isToday = isSameDay(day, today);
            const dateStr = format(day, "yyyy-MM-dd");
            const dayRows = rows.filter((r) => {
              const raw = String(r.values[datePropId] ?? "");
              if (!raw) return false;
              const parsed = parseISO(raw);
              return !Number.isNaN(parsed.getTime()) && isSameDay(parsed, day);
            });

            return (
              <div
                key={day.toISOString()}
                data-testid={`calendar-cell-${dateStr}`}
                className="group min-h-[104px] border-l border-t border-[var(--notme-border)] p-1.5"
                style={{
                  backgroundColor: inMonth ? "var(--notme-bg-app)" : "var(--notme-bg-sidebar)",
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium"
                    style={
                      isToday
                        ? { backgroundColor: "var(--notme-accent)", color: "#fff" }
                        : { color: "var(--notme-text-secondary)" }
                    }
                  >
                    {format(day, "d")}
                  </span>
                  <NotmeButton
                    data-testid={`calendar-add-${dateStr}`}
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Tambah item pada ${dateStr}`}
                    className="h-5 w-5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
                    onClick={() => onAddRowOnDate(dateStr)}
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </NotmeButton>
                </div>

                <div className="mt-1 flex flex-col gap-1">
                  {dayRows.map((item) => {
                    const status = statusProp ? String(item.values[statusProp.id] ?? "") : "";
                    const st = getToneStyle(getOptionTone(statusProp, status));
                    return (
                      <NotmeButton
                        key={item.id}
                        variant="ghost"
                        size="sm"
                        className="h-auto w-full justify-start rounded-[6px] px-2 py-1 text-left text-xs font-medium"
                        style={{ backgroundColor: st.bg, color: st.color }}
                        onClick={() => onOpenRow(item)}
                      >
                        <span className="truncate">{String(item.values.title ?? "Untitled")}</span>
                      </NotmeButton>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
