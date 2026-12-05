import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeftRight,
  Calendar,
  CheckSquare,
  ChevronDownCircle,
  Hash,
  Info,
  Link2,
  List,
  Plus,
  Sigma,
  Star,
  Tag,
  Trash2,
  Type,
  X,
} from "lucide-react";
import {
  NotmeButton,
  NotmeInput,
  NotmeModal,
  NotmeSelect,
  NotmeTextarea,
} from "@/components/ui";
import {
  evaluateFormula,
  getToneStyle,
  type ParsedRow,
  type PropertyDef,
  type PropertyType,
  type SelectOption,
} from "./databaseEngine";

const PROPERTY_TYPES: { type: PropertyType; label: string; icon: ReactNode }[] = [
  { type: "text", label: "Text", icon: <Type className="h-4 w-4" aria-hidden="true" /> },
  { type: "number", label: "Number", icon: <Hash className="h-4 w-4" aria-hidden="true" /> },
  { type: "select", label: "Select", icon: <ChevronDownCircle className="h-4 w-4" aria-hidden="true" /> },
  { type: "multi_select", label: "Multi-select", icon: <List className="h-4 w-4" aria-hidden="true" /> },
  { type: "date", label: "Date", icon: <Calendar className="h-4 w-4" aria-hidden="true" /> },
  { type: "checkbox", label: "Checkbox", icon: <CheckSquare className="h-4 w-4" aria-hidden="true" /> },
  { type: "url", label: "URL", icon: <Link2 className="h-4 w-4" aria-hidden="true" /> },
  { type: "tag", label: "Tag", icon: <Tag className="h-4 w-4" aria-hidden="true" /> },
  { type: "scale", label: "Skala 1–5", icon: <Star className="h-4 w-4" aria-hidden="true" /> },
  { type: "relation", label: "Relation", icon: <ArrowLeftRight className="h-4 w-4" aria-hidden="true" /> },
  { type: "rollup", label: "Rollup", icon: <Sigma className="h-4 w-4" aria-hidden="true" /> },
  {
    type: "formula",
    label: "Formula",
    icon: <span className="w-4 text-center font-serif italic font-semibold">fx</span>,
  },
];

const OPTION_TONES: { value: SelectOption["tone"]; label: string }[] = [
  { value: "neutral", label: "Netral" },
  { value: "accent", label: "Aksen" },
  { value: "success", label: "Hijau" },
  { value: "warning", label: "Kuning" },
  { value: "danger", label: "Merah" },
];

const FORMULA_HINTS = ["prop()", "if()", "sum()", "round()", "dateBetween()"];

interface PropertyEditorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  properties: PropertyDef[];
  editingProperty?: PropertyDef | null;
  sampleRow?: ParsedRow;
  onSaveProperty: (prop: PropertyDef) => void;
  onDeleteProperty?: (propId: string) => void;
}

export function PropertyEditorModal({
  open,
  onOpenChange,
  properties,
  editingProperty,
  sampleRow,
  onSaveProperty,
  onDeleteProperty,
}: PropertyEditorModalProps) {
  const [name, setName] = useState("Skor");
  const [propType, setPropType] = useState<PropertyType>("formula");
  const [formula, setFormula] = useState('prop("Estimasi") * 2');
  const [options, setOptions] = useState<SelectOption[]>([
    { label: "Opsi A", tone: "accent" },
    { label: "Opsi B", tone: "success" },
  ]);
  const [newOptLabel, setNewOptLabel] = useState("");
  const [newOptTone, setNewOptTone] = useState<SelectOption["tone"]>("accent");

  useEffect(() => {
    if (!open) return;
    if (editingProperty) {
      setName(editingProperty.name);
      setPropType(editingProperty.type);
      setFormula(editingProperty.formula ?? 'prop("Estimasi") * 2');
      setOptions(
        editingProperty.options ?? [
          { label: "Opsi A", tone: "accent" },
          { label: "Opsi B", tone: "success" },
        ]
      );
    } else {
      setName("Skor");
      setPropType("formula");
      setFormula('prop("Estimasi") * 2');
      setOptions([
        { label: "Opsi A", tone: "accent" },
        { label: "Opsi B", tone: "success" },
      ]);
    }
  }, [open, editingProperty]);

  const previewValue =
    propType === "formula"
      ? evaluateFormula(formula, sampleRow?.values ?? { estimate: 8 }, properties)
      : "—";

  const hasOptions = propType === "select" || propType === "multi_select" || propType === "tag";

  const addOption = () => {
    const clean = newOptLabel.trim();
    if (!clean || options.some((o) => o.label.toLowerCase() === clean.toLowerCase())) return;
    setOptions((prev) => [...prev, { label: clean, tone: newOptTone }]);
    setNewOptLabel("");
  };

  const handleSave = () => {
    const cleanName = name.trim() || "Properti Baru";
    const baseId = editingProperty
      ? editingProperty.id
      : cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const uniqueId =
      !editingProperty && properties.some((p) => p.id === baseId)
        ? `${baseId}_${Date.now().toString(36).slice(-3)}`
        : baseId;

    onSaveProperty({
      id: uniqueId,
      name: cleanName,
      type: propType,
      formula: propType === "formula" ? formula : undefined,
      options: hasOptions ? options : undefined,
    });
    onOpenChange(false);
  };

  return (
    <NotmeModal
      open={open}
      onOpenChange={onOpenChange}
      maxWidthClassName="max-w-[720px]"
      contentClassName="p-0 overflow-hidden"
      hideCloseButton
    >
      <div className="flex min-h-[440px]">
        {/* Left Property Types List */}
        <div className="w-[200px] shrink-0 border-r border-[var(--notme-border)] bg-[var(--notme-bg-sidebar)] px-2.5 py-4">
          <div className="px-2.5 pb-2 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
            TIPE PROPERTI
          </div>
          <div className="flex flex-col gap-0.5">
            {PROPERTY_TYPES.map((item) => (
              <NotmeButton
                key={item.type}
                variant={propType === item.type ? "subtle" : "ghost"}
                size="sm"
                className="h-8 w-full justify-start gap-2.5 px-2.5"
                leftIcon={item.icon}
                onClick={() => setPropType(item.type)}
              >
                {item.label}
              </NotmeButton>
            ))}
          </div>
        </div>

        {/* Right Property Form */}
        <div className="flex flex-1 flex-col p-6">
          <h2 className="m-0 mb-4 text-xl font-semibold text-[var(--notme-text-primary)]">
            {editingProperty ? `Edit Properti: ${editingProperty.name}` : "Tambah Properti Baru"}
          </h2>

          <NotmeInput
            data-testid="prop-editor-name"
            label="NAMA KOLOM"
            value={name}
            onChange={(e) => setName(e.target.value)}
            containerClassName="mb-4"
          />

          {hasOptions && (
            <div className="mb-4 flex flex-col gap-2">
              <div className="text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
                PILIHAN OPSI
              </div>
              <div className="flex flex-wrap gap-1.5">
                {options.map((opt) => {
                  const st = getToneStyle(opt.tone);
                  return (
                    <span
                      key={opt.label}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                      style={{ backgroundColor: st.bg, color: st.color }}
                    >
                      {opt.label}
                      <NotmeButton
                        variant="ghost"
                        size="icon-sm"
                        className="h-4 w-4 p-0 hover:bg-black/10"
                        aria-label={`Hapus opsi ${opt.label}`}
                        onClick={() =>
                          setOptions((prev) => prev.filter((x) => x.label !== opt.label))
                        }
                      >
                        <X className="h-2.5 w-2.5" aria-hidden="true" />
                      </NotmeButton>
                    </span>
                  );
                })}
              </div>
              <div className="flex items-center gap-2">
                <NotmeInput
                  data-testid="prop-new-option-input"
                  inputSize="sm"
                  value={newOptLabel}
                  onChange={(e) => setNewOptLabel(e.target.value)}
                  placeholder="Tambah opsi baru..."
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addOption();
                    }
                  }}
                />
                <NotmeSelect
                  value={newOptTone}
                  onValueChange={(v) => setNewOptTone(v as SelectOption["tone"])}
                  options={OPTION_TONES}
                  className="w-28"
                />
                <NotmeButton
                  data-testid="prop-new-option-add"
                  variant="secondary"
                  size="sm"
                  leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={addOption}
                >
                  Tambah
                </NotmeButton>
              </div>
            </div>
          )}

          {propType === "formula" && (
            <>
              <NotmeTextarea
                label="FORMULA"
                monospace
                rows={3}
                value={formula}
                onChange={(e) => setFormula(e.target.value)}
              />

              <div className="my-3 flex flex-wrap gap-1.5">
                {FORMULA_HINTS.map((fn) => (
                  <NotmeButton
                    key={fn}
                    variant="secondary"
                    size="sm"
                    className="h-6 rounded-full px-2.5 font-mono text-[11px]"
                    onClick={() => setFormula((f) => `${f} ${fn}`.trim())}
                  >
                    {fn}
                  </NotmeButton>
                ))}
              </div>

              <div className="flex items-center gap-2 rounded-[10px] border border-[var(--notme-accent-border)] bg-[var(--notme-accent-tint)] px-3.5 py-2.5 text-sm">
                <Info className="h-4 w-4 text-[var(--notme-accent-text)]" aria-hidden="true" />
                <span>
                  Pratinjau baris 1: <strong>{String(previewValue)}</strong>
                </span>
              </div>
            </>
          )}

          <div className="mt-auto flex items-center justify-between gap-2.5 pt-5">
            <div>
              {editingProperty &&
                editingProperty.id !== "title" &&
                onDeleteProperty && (
                  <NotmeButton
                    data-testid="prop-editor-delete"
                    variant="danger"
                    size="sm"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => {
                      onDeleteProperty(editingProperty.id);
                      onOpenChange(false);
                    }}
                  >
                    Hapus Properti
                  </NotmeButton>
                )}
            </div>
            <div className="flex gap-2.5">
              <NotmeButton variant="secondary" onClick={() => onOpenChange(false)}>
                Batal
              </NotmeButton>
              <NotmeButton data-testid="prop-editor-save" variant="primary" onClick={handleSave}>
                Simpan
              </NotmeButton>
            </div>
          </div>
        </div>
      </div>
    </NotmeModal>
  );
}
