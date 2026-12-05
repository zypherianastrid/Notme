import { useState } from "react";
import { Check, Eye, EyeOff, Pencil, Plus, Send, Star } from "lucide-react";
import {
  NotmeBadge,
  NotmeButton,
  NotmeInput,
  NotmeSelect,
  NotmeTextarea,
  notmeToast,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import type { DatabaseViewConfig, PropertyDef } from "../databaseEngine";

interface FormViewProps {
  properties: PropertyDef[];
  config: DatabaseViewConfig;
  onUpdateConfig: (patch: Partial<DatabaseViewConfig>) => void;
  onAddProperty: () => void;
  onSubmit: (values: Record<string, unknown>) => Promise<void> | void;
}

export function FormView({
  properties,
  config,
  onUpdateConfig,
  onAddProperty,
  onSubmit,
}: FormViewProps) {
  const fields = properties.filter(
    (p) => p.type !== "formula" && p.type !== "rollup" && p.type !== "relation"
  );
  const hidden = new Set(config.formHiddenProps ?? []);
  const required = new Set(config.formRequiredProps ?? []);
  const [builderMode, setBuilderMode] = useState(false);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [busy, setBusy] = useState(false);

  const visibleFields = builderMode ? fields : fields.filter((f) => !hidden.has(f.id));
  const set = (id: string, v: unknown) => setValues((prev) => ({ ...prev, [id]: v }));

  const toggleHidden = (propId: string) => {
    const next = new Set(hidden);
    if (next.has(propId)) next.delete(propId);
    else next.add(propId);
    onUpdateConfig({ formHiddenProps: Array.from(next) });
  };

  const toggleRequired = (propId: string) => {
    const next = new Set(required);
    if (next.has(propId)) next.delete(propId);
    else next.add(propId);
    onUpdateConfig({ formRequiredProps: Array.from(next) });
  };

  const submit = async () => {
    for (const f of visibleFields) {
      if (required.has(f.id)) {
        const v = values[f.id];
        if (v === undefined || v === null || v === "") {
          notmeToast.error({ title: `Kolom "${f.name}" wajib diisi` });
          return;
        }
      }
    }
    setBusy(true);
    try {
      await onSubmit(values);
      setValues({});
      notmeToast.success({
        title: "Jawaban formulir terkirim",
        description: "Baris baru ditambahkan ke database.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-testid="db-form-view"
      className="mx-auto flex max-w-[600px] flex-col gap-4 rounded-[14px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--notme-border)] pb-4">
        <div className="min-w-0 flex-1">
          {builderMode ? (
            <div className="flex flex-col gap-2">
              <NotmeInput
                data-testid="form-title-input"
                value={config.formTitle ?? "Formulir Masukan"}
                onChange={(e) => onUpdateConfig({ formTitle: e.target.value })}
                className="text-lg font-bold"
                placeholder="Judul formulir..."
              />
              <NotmeInput
                inputSize="sm"
                value={config.formDescription ?? "Isi jawaban di bawah untuk menambahkan entri baru ke database."}
                onChange={(e) => onUpdateConfig({ formDescription: e.target.value })}
                placeholder="Deskripsi formulir..."
              />
            </div>
          ) : (
            <>
              <h2 className="m-0 text-xl font-bold text-[var(--notme-text-primary)]">
                {config.formTitle ?? "Formulir Masukan"}
              </h2>
              <p className="m-0 mt-1 text-xs text-[var(--notme-text-muted)]">
                {config.formDescription ??
                  "Isi jawaban di bawah untuk menambahkan entri baru ke database."}
              </p>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {builderMode && (
            <NotmeButton
              data-testid="form-add-question-btn"
              variant="secondary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={onAddProperty}
            >
              Pertanyaan
            </NotmeButton>
          )}
          <NotmeButton
            data-testid="form-builder-toggle"
            variant={builderMode ? "subtle" : "secondary"}
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => setBuilderMode((b) => !b)}
          >
            {builderMode ? "Pratinjau Isi" : "Kustomisasi Form"}
          </NotmeButton>
        </div>
      </div>

      {visibleFields.map((p) => {
        const isHidden = hidden.has(p.id);
        const isRequired = required.has(p.id);
        return (
          <div
            key={p.id}
            className={cn(
              "flex flex-col gap-1.5 rounded-[10px]",
              builderMode && "border border-[var(--notme-border)] bg-[var(--notme-bg-subtle)] p-3",
              isHidden && "opacity-50"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--notme-text-muted)]">
                {p.name}
                {isRequired && <span className="ml-1 text-[#DC2626]">*</span>}
              </span>

              {builderMode && (
                <div className="flex items-center gap-1">
                  <NotmeButton
                    variant={isRequired ? "subtle" : "ghost"}
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={() => toggleRequired(p.id)}
                  >
                    {isRequired ? "Wajib ✓" : "Wajib"}
                  </NotmeButton>
                  <NotmeButton
                    variant="ghost"
                    size="icon-sm"
                    aria-label={isHidden ? "Tampilkan pertanyaan" : "Sembunyikan pertanyaan"}
                    className="h-6 w-6"
                    onClick={() => toggleHidden(p.id)}
                  >
                    {isHidden ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </NotmeButton>
                </div>
              )}
            </div>

            {p.type === "scale" ? (
              <div className="flex items-center gap-1" data-testid={`form-scale-${p.id}`}>
                {[1, 2, 3, 4, 5].map((n) => {
                  const on = Number(values[p.id] ?? 0) >= n;
                  return (
                    <NotmeButton
                      key={n}
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Skala ${n}`}
                      onClick={() => set(p.id, n)}
                    >
                      <Star
                        className={cn(
                          "h-5 w-5 transition-colors duration-150",
                          on
                            ? "fill-[var(--notme-accent)] text-[var(--notme-accent)]"
                            : "text-[var(--notme-border-strong)]"
                        )}
                        aria-hidden="true"
                      />
                    </NotmeButton>
                  );
                })}
                {values[p.id] ? (
                  <NotmeBadge variant="accent">{`${String(values[p.id])} / 5`}</NotmeBadge>
                ) : null}
              </div>
            ) : p.type === "select" || p.type === "tag" ? (
              <NotmeSelect
                value={String(values[p.id] ?? "")}
                onValueChange={(v) => set(p.id, v)}
                options={(p.options ?? []).map((o) => ({ value: o.label, label: o.label }))}
              />
            ) : p.type === "checkbox" ? (
              <NotmeButton
                variant={values[p.id] ? "subtle" : "secondary"}
                size="sm"
                className="w-fit"
                leftIcon={values[p.id] ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : undefined}
                onClick={() => set(p.id, !values[p.id])}
              >
                {values[p.id] ? "Ya" : "Tidak"}
              </NotmeButton>
            ) : p.type === "number" ? (
              <NotmeInput
                inputSize="md"
                type="number"
                value={String(values[p.id] ?? "")}
                onChange={(e) => set(p.id, e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="0"
              />
            ) : p.type === "date" ? (
              <NotmeInput
                inputSize="md"
                type="date"
                value={String(values[p.id] ?? "")}
                onChange={(e) => set(p.id, e.target.value)}
              />
            ) : p.id === "notes" || p.name.toLowerCase().includes("catatan") ? (
              <NotmeTextarea
                rows={3}
                value={String(values[p.id] ?? "")}
                onChange={(e) => set(p.id, e.target.value)}
              />
            ) : (
              <NotmeInput
                inputSize="md"
                value={String(values[p.id] ?? "")}
                onChange={(e) => set(p.id, e.target.value)}
                placeholder="Jawaban Anda"
              />
            )}
          </div>
        );
      })}

      <NotmeButton
        data-testid="db-form-submit"
        variant="primary"
        className="w-fit"
        disabled={busy}
        leftIcon={<Send className="h-4 w-4" aria-hidden="true" />}
        onClick={() => void submit()}
      >
        Kirim
      </NotmeButton>
    </div>
  );
}
