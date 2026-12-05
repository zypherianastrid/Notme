import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  EyeOff,
  Maximize2,
  Pencil,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import {
  NotmeBadge,
  NotmeButton,
  NotmeCheckbox,
  NotmeDropdown,
  NotmeDropdownItem,
  NotmeDropdownSeparator,
  NotmeInput,
  NotmePopover,
  NotmeSelect,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { isSafeHttpUrl } from "@/lib/tauri-api";
import {
  evaluateFormula,
  getOptionTone,
  getToneStyle,
  type ParsedRow,
  type PropertyDef,
} from "../databaseEngine";

interface TableViewProps {
  properties: PropertyDef[];
  hiddenProps?: string[];
  rows: ParsedRow[];
  groupBy: string | null;
  onUpdateCell: (rowId: string, propId: string, value: unknown) => void;
  onAddRow: () => void;
  onDeleteRow: (rowId: string) => void;
  onOpenRow: (row: ParsedRow) => void;
  onEditProperty: (prop: PropertyDef) => void;
  onAddProperty: () => void;
  onHideProperty: (propId: string) => void;
  onSortByProperty: (propId: string, direction: "asc" | "desc") => void;
}

const columnHelper = createColumnHelper<ParsedRow>();

function DebouncedCellInput({
  rowId,
  propId,
  value,
  type = "text",
  containerClassName,
  className,
  onCommit,
}: {
  rowId: string;
  propId: string;
  value: unknown;
  type?: "text" | "number" | "date";
  containerClassName?: string;
  className?: string;
  onCommit: (rowId: string, propId: string, val: unknown) => void;
}) {
  const external = String(value ?? "");
  const [draft, setDraft] = useState(external);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRef = useRef({ rowId, propId, type, draft, external, onCommit });
  latestRef.current = { rowId, propId, type, draft, external, onCommit };

  useEffect(() => {
    setDraft(external);
  }, [rowId, propId, external]);

  const flushNow = (valStr: string) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const { rowId: rId, propId: pId, type: t, external: ext, onCommit: cb } = latestRef.current;
    if (valStr !== ext) {
      cb(rId, pId, t === "number" ? Number(valStr) : valStr);
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
        const { rowId: rId, propId: pId, type: t, draft: d, external: ext, onCommit: cb } = latestRef.current;
        if (d !== ext) cb(rId, pId, t === "number" ? Number(d) : d);
      }
    };
  }, []);

  return (
    <NotmeInput
      inputSize="sm"
      type={type}
      containerClassName={containerClassName}
      value={draft}
      onChange={(e) => {
        const next = e.target.value;
        setDraft(next);
        if (type === "date") {
          onCommit(rowId, propId, next);
          return;
        }
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => flushNow(next), 250);
      }}
      onBlur={() => flushNow(draft)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          flushNow(draft);
          e.currentTarget.blur();
        }
      }}
      className={className}
    />
  );
}

export function TableView({
  properties,
  hiddenProps = [],
  rows,
  groupBy,
  onUpdateCell,
  onAddRow,
  onDeleteRow,
  onOpenRow,
  onEditProperty,
  onAddProperty,
  onHideProperty,
  onSortByProperty,
}: TableViewProps) {
  const visibleProps = useMemo(
    () => properties.filter((p) => !hiddenProps.includes(p.id)),
    [properties, hiddenProps]
  );

  const columns = useMemo(
    () => [
      ...visibleProps.map((prop) =>
        columnHelper.accessor((row) => row.values[prop.id], {
          id: prop.id,
          header: () => (
            <NotmeDropdown
              trigger={
                <NotmeButton
                  data-testid={`table-col-header-${prop.id}`}
                  variant="ghost"
                  size="sm"
                  className="h-7 px-1.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]"
                >
                  {prop.name.toUpperCase()}
                </NotmeButton>
              }
            >
              <NotmeDropdownItem
                icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                onSelect={() => onEditProperty(prop)}
              >
                Edit / Ganti Nama Kolom
              </NotmeDropdownItem>
              <NotmeDropdownItem
                icon={<ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />}
                onSelect={() => onSortByProperty(prop.id, "asc")}
              >
                Urutkan A → Z / Kecil
              </NotmeDropdownItem>
              <NotmeDropdownItem
                icon={<ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />}
                onSelect={() => onSortByProperty(prop.id, "desc")}
              >
                Urutkan Z → A / Besar
              </NotmeDropdownItem>
              {prop.id !== "title" && (
                <>
                  <NotmeDropdownSeparator />
                  <NotmeDropdownItem
                    icon={<EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}
                    onSelect={() => onHideProperty(prop.id)}
                  >
                    Sembunyikan Kolom
                  </NotmeDropdownItem>
                </>
              )}
            </NotmeDropdown>
          ),
          cell: ({ row }) => {
            const r = row.original;
            const val = r.values[prop.id];

            if (prop.type === "checkbox") {
              return (
                <NotmeCheckbox
                  checked={Boolean(val)}
                  onCheckedChange={(checked) => onUpdateCell(r.id, prop.id, checked === true)}
                />
              );
            }

            if (prop.type === "scale") {
              return (
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <NotmeButton
                      key={n}
                      variant="ghost"
                      size="icon-sm"
                      className="h-6 w-6 p-0"
                      aria-label={`Skala ${n}`}
                      onClick={() => onUpdateCell(r.id, prop.id, n)}
                    >
                      <Star
                        className={cn(
                          "h-3.5 w-3.5",
                          Number(val ?? 0) >= n
                            ? "fill-[var(--notme-accent)] text-[var(--notme-accent)]"
                            : "text-[var(--notme-border-strong)]"
                        )}
                        aria-hidden="true"
                      />
                    </NotmeButton>
                  ))}
                </div>
              );
            }

            if (prop.type === "formula") {
              const computed = evaluateFormula(prop.formula ?? "", r.values, properties);
              return <NotmeBadge variant="mono">{String(computed)}</NotmeBadge>;
            }

            if ((prop.type === "select" || prop.type === "tag") && prop.options) {
              return (
                <NotmeSelect
                  value={String(val ?? prop.options[0]?.label ?? "")}
                  onValueChange={(next) => onUpdateCell(r.id, prop.id, next)}
                  options={prop.options.map((o) => ({ value: o.label, label: o.label }))}
                  className="w-36"
                />
              );
            }

            if (prop.type === "multi_select") {
              const selectedList = Array.isArray(val) ? (val as string[]) : [];
              const opts = prop.options ?? [];
              return (
                <NotmePopover
                  trigger={
                    <NotmeButton
                      variant="ghost"
                      size="sm"
                      className="h-7 w-full justify-start gap-1 px-1.5 font-normal"
                    >
                      {selectedList.length === 0 ? (
                        <span className="text-xs text-[var(--notme-text-muted)]">Pilih...</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {selectedList.slice(0, 3).map((item) => (
                            <NotmeBadge key={item} variant="accent">
                              {item}
                            </NotmeBadge>
                          ))}
                        </div>
                      )}
                    </NotmeButton>
                  }
                >
                  <div className="flex w-44 flex-col gap-1">
                    {opts.map((o) => {
                      const active = selectedList.includes(o.label);
                      return (
                        <NotmeButton
                          key={o.label}
                          variant={active ? "subtle" : "ghost"}
                          size="sm"
                          className="h-7 justify-start px-2 text-xs"
                          onClick={() => {
                            const next = active
                              ? selectedList.filter((x) => x !== o.label)
                              : [...selectedList, o.label];
                            onUpdateCell(r.id, prop.id, next);
                          }}
                        >
                          {o.label}
                        </NotmeButton>
                      );
                    })}
                  </div>
                </NotmePopover>
              );
            }

            if (prop.type === "url") {
              const rawUrl = String(val ?? "");
              const safeHref = isSafeHttpUrl(rawUrl) && /^https?:\/\//i.test(rawUrl);
              return (
                <div className="group/urlcell relative flex min-w-[140px] items-center">
                  <DebouncedCellInput
                    rowId={r.id}
                    propId={prop.id}
                    value={val}
                    containerClassName="min-w-0 flex-1"
                    onCommit={onUpdateCell}
                    className="h-7 w-full border-transparent bg-transparent px-1.5 pr-7 text-[var(--notme-accent-text)] hover:border-[var(--notme-border)] focus-within:border-[var(--notme-accent)] focus-within:bg-[var(--notme-bg-elevated)]"
                  />
                  {safeHref && (
                    <a
                      href={rawUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Buka ${rawUrl}`}
                      className="absolute right-1 inline-flex h-5 w-5 items-center justify-center rounded-[5px] text-[var(--notme-text-muted)] opacity-60 hover:bg-[var(--notme-border)]/50 hover:opacity-100 focus-visible:opacity-100"
                    >
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              );
            }

            if (prop.id === "title") {
              return (
                <div className="group/titlecell relative flex min-w-[200px] items-center">
                  <DebouncedCellInput
                    rowId={r.id}
                    propId={prop.id}
                    value={val}
                    containerClassName="min-w-0 flex-1"
                    onCommit={onUpdateCell}
                    className="h-7 w-full border-transparent bg-transparent px-1.5 font-medium hover:border-[var(--notme-border)] focus-within:border-[var(--notme-accent)] focus-within:bg-[var(--notme-bg-elevated)]"
                  />
                  <NotmeButton
                    data-testid="table-open-row-btn"
                    variant="secondary"
                    size="sm"
                    className="absolute right-1 top-1/2 h-6 -translate-y-1/2 px-2 text-[11px] opacity-0 shadow-[var(--notme-shadow-sm)] transition-opacity group-hover/titlecell:opacity-100 group-focus-within/titlecell:opacity-100 focus-visible:opacity-100"
                    leftIcon={<Maximize2 className="h-3 w-3" aria-hidden="true" />}
                    onClick={() => onOpenRow(r)}
                  >
                    Buka
                  </NotmeButton>
                </div>
              );
            }

            return (
              <DebouncedCellInput
                rowId={r.id}
                propId={prop.id}
                value={val}
                type={prop.type === "number" ? "number" : prop.type === "date" ? "date" : "text"}
                onCommit={onUpdateCell}
                className="h-7 border-transparent bg-transparent px-1.5 hover:border-[var(--notme-border)] focus-within:border-[var(--notme-accent)] focus-within:bg-[var(--notme-bg-elevated)]"
              />
            );
          },
        })
      ),
      columnHelper.display({
        id: "actions",
        header: () => (
          <NotmeButton
            data-testid="table-add-col-btn"
            variant="ghost"
            size="icon-sm"
            className="h-6 w-6"
            aria-label="Tambah kolom properti"
            onClick={onAddProperty}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </NotmeButton>
        ),
        cell: ({ row }) => (
          <div className="flex items-center gap-0.5">
            <NotmeButton
              variant="ghost"
              size="icon-sm"
              aria-label="Detail baris"
              onClick={() => onOpenRow(row.original)}
            >
              <Maximize2 className="h-3.5 w-3.5 text-[var(--notme-text-muted)]" aria-hidden="true" />
            </NotmeButton>
            <NotmeButton
              variant="ghost"
              size="icon-sm"
              aria-label="Hapus baris"
              onClick={() => onDeleteRow(row.original.id)}
            >
              <Trash2 className="h-3.5 w-3.5 text-[var(--notme-text-muted)]" aria-hidden="true" />
            </NotmeButton>
          </div>
        ),
      }),
    ],
    [
      visibleProps,
      properties,
      onUpdateCell,
      onDeleteRow,
      onOpenRow,
      onEditProperty,
      onAddProperty,
      onHideProperty,
      onSortByProperty,
    ]
  );

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const groupedRows = useMemo(() => {
    if (!groupBy) return null;
    const groups = new Map<string, ReturnType<typeof table.getRowModel>["rows"]>();
    for (const row of table.getRowModel().rows) {
      const key = String(row.original.values[groupBy] ?? "Lainnya");
      const arr = groups.get(key) ?? [];
      arr.push(row);
      groups.set(key, arr);
    }
    return Array.from(groups.entries());
  }, [groupBy, table, rows]); // eslint-disable-line react-hooks/exhaustive-deps

  const groupProp = properties.find((p) => p.id === groupBy);

  return (
    <div data-testid="db-view-table" className="w-full overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id} className="h-9 border-y border-[var(--notme-border)]">
              {hg.headers.map((header) => (
                <th key={header.id} scope="col" className="px-2">
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {groupedRows
            ? groupedRows.map(([groupName, groupItems]) => {
                const st = getToneStyle(getOptionTone(groupProp, groupName));
                return (
                  <Fragment key={`grp-${groupName}`}>
                    <tr className="bg-[var(--notme-bg-sidebar)]/70">
                      <td colSpan={columns.length} className="px-3 py-2">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
                          style={{ backgroundColor: st.bg, color: st.color }}
                        >
                          {groupName} ({groupItems.length})
                        </span>
                      </td>
                    </tr>
                    {groupItems.map((row) => (
                      <tr
                        key={row.id}
                        data-testid="db-table-row"
                        className="h-11 border-b border-[var(--notme-border)] transition-colors hover:bg-[var(--notme-bg-subtle)]"
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} className="px-2 py-1">
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                );
              })
            : table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  data-testid="db-table-row"
                  className="h-11 border-b border-[var(--notme-border)] transition-colors hover:bg-[var(--notme-bg-subtle)]"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-2 py-1">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>

      <div className="mt-3">
        <NotmeButton
          data-testid="db-new-row-btn"
          variant="ghost"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          onClick={onAddRow}
        >
          Baris baru
        </NotmeButton>
      </div>
    </div>
  );
}
