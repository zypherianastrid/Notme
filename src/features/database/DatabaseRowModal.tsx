import { CopyPlus, Star, Trash2, X } from "lucide-react";
import {
  NotmeBadge,
  NotmeButton,
  NotmeCheckbox,
  NotmeInput,
  NotmeModal,
  NotmeSelect,
  NotmeTextarea,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { evaluateFormula, type ParsedRow, type PropertyDef } from "./databaseEngine";

const COVER_CHOICES = [
  { id: "", label: "Bawaan" },
  { id: "linear-gradient(135deg,#6366f1,#8b5cf6)", label: "Indigo" },
  { id: "linear-gradient(135deg,#0f766e,#14b8a6)", label: "Teal" },
  { id: "linear-gradient(135deg,#be185d,#f472b6)", label: "Rose" },
  { id: "linear-gradient(135deg,#c2410c,#fb923c)", label: "Orange" },
  { id: "linear-gradient(135deg,#1e293b,#475569)", label: "Slate" },
];

interface DatabaseRowModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  row: ParsedRow | null;
  properties: PropertyDef[];
  onUpdateCell: (rowId: string, propId: string, value: unknown) => void;
  onDuplicateRow: (row: ParsedRow) => void;
  onDeleteRow: (rowId: string) => void;
}

export function DatabaseRowModal({
  open,
  onOpenChange,
  row,
  properties,
  onUpdateCell,
  onDuplicateRow,
  onDeleteRow,
}: DatabaseRowModalProps) {
  if (!row) return null;

  const titleProp = properties.find((p) => p.id === "title") ?? properties[0];
  const titleVal = titleProp ? String(row.values[titleProp.id] ?? "") : "";
  const otherProps = properties.filter((p) => p.id !== titleProp?.id);
  const coverBg = String(row.values._cover ?? "");

  return (
    <NotmeModal
      open={open}
      onOpenChange={onOpenChange}
      maxWidthClassName="max-w-[680px]"
      contentClassName="p-0 overflow-hidden bg-[var(--notme-bg-elevated)]"
      hideCloseButton
    >
      <div data-testid="db-row-modal" className="flex max-h-[82vh] flex-col overflow-y-auto bg-[var(--notme-bg-elevated)]">
        {coverBg && (
          <div className="h-24 w-full shrink-0" style={{ backgroundImage: coverBg }} />
        )}

        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-3">
            {titleProp && (
              <NotmeInput
                data-testid="db-row-modal-title"
                containerClassName="min-w-0 flex-1"
                value={titleVal}
                onChange={(e) => onUpdateCell(row.id, titleProp.id, e.target.value)}
                placeholder="Judul item..."
                className="h-auto w-full border-transparent bg-transparent px-0 py-0.5 text-2xl font-bold focus-within:border-[var(--notme-border)] focus-within:bg-[var(--notme-bg-subtle)] focus-within:px-2"
              />
            )}
            <NotmeButton
              variant="ghost"
              size="icon-sm"
              aria-label="Tutup"
              onClick={() => onOpenChange(false)}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </NotmeButton>
          </div>

          <div className="flex flex-col gap-2.5 border-y border-[var(--notme-border)] py-3">
            {otherProps.map((prop) => {
              const val = row.values[prop.id];
              return (
                <div key={prop.id} className="grid grid-cols-[140px_1fr] items-center gap-3 text-sm">
                  <span className="truncate text-xs font-medium text-[var(--notme-text-muted)]">
                    {prop.name}
                  </span>

                  <div>
                    {prop.type === "checkbox" ? (
                      <NotmeCheckbox
                        checked={Boolean(val)}
                        onCheckedChange={(c) => onUpdateCell(row.id, prop.id, c === true)}
                      />
                    ) : prop.type === "formula" ? (
                      <NotmeBadge variant="mono">
                        {String(evaluateFormula(prop.formula ?? "", row.values, properties))}
                      </NotmeBadge>
                    ) : prop.type === "scale" ? (
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <NotmeButton
                            key={n}
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Skala ${n}`}
                            onClick={() => onUpdateCell(row.id, prop.id, n)}
                          >
                            <Star
                              className={cn(
                                "h-4 w-4",
                                Number(val ?? 0) >= n
                                  ? "fill-[var(--notme-accent)] text-[var(--notme-accent)]"
                                  : "text-[var(--notme-border-strong)]"
                              )}
                              aria-hidden="true"
                            />
                          </NotmeButton>
                        ))}
                      </div>
                    ) : prop.type === "select" || prop.type === "tag" ? (
                      <NotmeSelect
                        value={String(val ?? "")}
                        onValueChange={(next) => onUpdateCell(row.id, prop.id, next)}
                        options={(prop.options ?? []).map((o) => ({
                          value: o.label,
                          label: o.label,
                        }))}
                      />
                    ) : prop.type === "multi_select" ? (
                      <div className="flex flex-wrap gap-1.5">
                        {(prop.options ?? []).map((o) => {
                          const selected = Array.isArray(val) ? val.includes(o.label) : false;
                          return (
                            <NotmeButton
                              key={o.label}
                              variant={selected ? "subtle" : "secondary"}
                              size="sm"
                              className="h-6 rounded-full px-2.5 text-xs"
                              onClick={() => {
                                const cur = Array.isArray(val) ? (val as string[]) : [];
                                const next = selected
                                  ? cur.filter((x) => x !== o.label)
                                  : [...cur, o.label];
                                onUpdateCell(row.id, prop.id, next);
                              }}
                            >
                              {o.label}
                            </NotmeButton>
                          );
                        })}
                      </div>
                    ) : (
                      <NotmeInput
                        inputSize="sm"
                        type={prop.type === "number" ? "number" : prop.type === "date" ? "date" : "text"}
                        value={String(val ?? "")}
                        onChange={(e) =>
                          onUpdateCell(
                            row.id,
                            prop.id,
                            prop.type === "number" ? Number(e.target.value) : e.target.value
                          )
                        }
                      />
                    )}
                  </div>
                </div>
              );
            })}

            <div className="grid grid-cols-[140px_1fr] items-center gap-3 text-sm">
              <span className="text-xs font-medium text-[var(--notme-text-muted)]">Sampul Galeri</span>
              <div className="flex flex-wrap gap-1.5">
                {COVER_CHOICES.map((c) => (
                  <NotmeButton
                    key={c.label}
                    variant={coverBg === c.id ? "subtle" : "secondary"}
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => onUpdateCell(row.id, "_cover", c.id)}
                  >
                    {c.label}
                  </NotmeButton>
                ))}
              </div>
            </div>
          </div>

          <NotmeTextarea
            label="CATATAN ITEM"
            rows={3}
            value={String(row.values._notes ?? "")}
            onChange={(e) => onUpdateCell(row.id, "_notes", e.target.value)}
            placeholder="Tambahkan detail, catatan rapat, atau konteks tugas..."
          />

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2">
              <NotmeButton
                data-testid="db-row-modal-duplicate"
                variant="secondary"
                size="sm"
                leftIcon={<CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => {
                  onDuplicateRow(row);
                  onOpenChange(false);
                }}
              >
                Duplikat
              </NotmeButton>
              <NotmeButton
                data-testid="db-row-modal-delete"
                variant="danger"
                size="sm"
                leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => {
                  onDeleteRow(row.id);
                  onOpenChange(false);
                }}
              >
                Hapus
              </NotmeButton>
            </div>
            <NotmeButton variant="primary" size="sm" onClick={() => onOpenChange(false)}>
              Selesai
            </NotmeButton>
          </div>
        </div>
      </div>
    </NotmeModal>
  );
}
