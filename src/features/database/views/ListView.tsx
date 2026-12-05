import { Maximize2, Plus, Trash2 } from "lucide-react";
import {
  NotmeBadge,
  NotmeButton,
  NotmeCheckbox,
  NotmeDropdown,
  NotmeDropdownItem,
} from "@/components/ui";
import { getOptionTone, getToneStyle, type ParsedRow, type PropertyDef } from "../databaseEngine";

interface ListViewProps {
  properties: PropertyDef[];
  hiddenProps?: string[];
  rows: ParsedRow[];
  onUpdateCell: (rowId: string, propId: string, value: unknown) => void;
  onAddRow: () => void;
  onDeleteRow: (id: string) => void;
  onOpenRow: (row: ParsedRow) => void;
}

export function ListView({
  properties,
  hiddenProps = [],
  rows,
  onUpdateCell,
  onAddRow,
  onDeleteRow,
  onOpenRow,
}: ListViewProps) {
  const titleProp = properties.find((p) => p.id === "title") ?? properties[0];
  const doneProp = properties.find((p) => p.type === "checkbox");
  const visibleOthers = properties.filter(
    (p) =>
      p.id !== titleProp?.id &&
      p.id !== doneProp?.id &&
      !hiddenProps.includes(p.id) &&
      p.type !== "formula" &&
      p.type !== "rollup"
  );

  return (
    <div data-testid="db-list-view" className="flex flex-col">
      {rows.map((row) => (
        <div
          key={row.id}
          data-testid="db-list-row"
          className="group flex items-center gap-3 border-b border-[var(--notme-border)] px-2 py-2.5 transition-colors duration-150 hover:bg-[var(--notme-bg-subtle)]"
        >
          {doneProp && (
            <NotmeCheckbox
              checked={Boolean(row.values[doneProp.id])}
              onCheckedChange={(c) => onUpdateCell(row.id, doneProp.id, c === true)}
            />
          )}

          <NotmeButton
            variant="ghost"
            size="sm"
            className="h-7 min-w-0 flex-1 justify-start px-1.5 text-left text-sm font-medium text-[var(--notme-text-primary)] hover:bg-transparent"
            onClick={() => onOpenRow(row)}
          >
            <span className="truncate">
              {titleProp ? String(row.values[titleProp.id] ?? "Tanpa judul") : "Tanpa judul"}
            </span>
          </NotmeButton>

          <div className="flex flex-wrap items-center gap-1.5">
            {visibleOthers.slice(0, 5).map((p) => {
              const val = row.values[p.id];
              if (p.type === "scale" && val) {
                return (
                  <NotmeBadge key={p.id} variant="accent">{`${String(val)} / 5`}</NotmeBadge>
                );
              }
              if ((p.type === "select" || p.type === "tag") && p.options?.length) {
                const st = getToneStyle(getOptionTone(p, String(val ?? p.options[0]?.label)));
                return (
                  <NotmeDropdown
                    key={p.id}
                    trigger={
                      <NotmeButton
                        variant="ghost"
                        size="sm"
                        className="h-6 rounded-full px-2.5 py-0 text-[11px] font-medium"
                        style={{ backgroundColor: st.bg, color: st.color }}
                      >
                        {String(val ?? p.options[0]?.label ?? p.name)}
                      </NotmeButton>
                    }
                  >
                    {p.options.map((opt) => (
                      <NotmeDropdownItem
                        key={opt.label}
                        onSelect={() => onUpdateCell(row.id, p.id, opt.label)}
                      >
                        {opt.label}
                      </NotmeDropdownItem>
                    ))}
                  </NotmeDropdown>
                );
              }
              if (val !== undefined && val !== null && val !== "") {
                return (
                  <span key={p.id} className="text-xs text-[var(--notme-text-muted)]">
                    {String(val)}
                  </span>
                );
              }
              return null;
            })}
          </div>

          <NotmeButton
            variant="ghost"
            size="icon-sm"
            aria-label="Edit item"
            className="opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
            onClick={() => onOpenRow(row)}
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
          <NotmeButton
            variant="ghost"
            size="icon-sm"
            aria-label="Hapus baris"
            className="opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
            onClick={() => onDeleteRow(row.id)}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
        </div>
      ))}
      <NotmeButton
        variant="ghost"
        size="sm"
        className="mt-1.5 w-fit text-[var(--notme-text-muted)]"
        leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
        onClick={onAddRow}
      >
        Baru
      </NotmeButton>
    </div>
  );
}
