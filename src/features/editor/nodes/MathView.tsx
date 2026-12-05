import { useMemo, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import katex from "katex";
import { Check, Copy, Pencil, Sigma, Trash2 } from "lucide-react";
import { NotmeButton, NotmeTextarea, notmeToast } from "@/components/ui";

const MATH_PRESETS = [
  { label: "Sigma", formula: "\\text{Skor} = \\sum_i w_i \\cdot x_i" },
  { label: "Pecahan", formula: "\\frac{a + b}{c - d}" },
  { label: "Integral", formula: "\\int_0^{\\infty} e^{-x^2} \\, dx = \\frac{\\sqrt{\\pi}}{2}" },
  { label: "E = mc^2", formula: "E = mc^2" },
];

export function MathView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const formula = String(node.attrs.formula ?? "\\text{Skor} = \\sum_i w_i \\cdot x_i");
  const [editing, setEditing] = useState(false);

  const html = useMemo(() => {
    try {
      return katex.renderToString(formula, {
        displayMode: true,
        throwOnError: false,
      });
    } catch {
      return `<span class="text-xs text-red-500">Invalid LaTeX</span>`;
    }
  }, [formula]);

  return (
    <NodeViewWrapper
      data-testid="block-math"
      contentEditable={false}
      className="group my-3.5 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] px-5 py-4"
    >
      <div className="mb-2.5 flex items-center gap-2 text-xs text-[var(--notme-text-muted)]">
        <Sigma className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Math (LaTeX)</span>
        <span className="flex-1" />
        <NotmeButton
          variant="ghost"
          size="sm"
          leftIcon={<Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          onClick={() => {
            void navigator.clipboard?.writeText(formula);
            notmeToast.success({ title: "Rumus LaTeX disalin" });
          }}
        >
          Salin
        </NotmeButton>
        <NotmeButton
          variant="secondary"
          size="sm"
          leftIcon={
            editing ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            )
          }
          onClick={() => setEditing((v) => !v)}
        >
          {editing ? "Selesai" : "Edit"}
        </NotmeButton>
        <NotmeButton
          variant="ghost"
          size="icon-sm"
          aria-label="Hapus rumus"
          className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
          onClick={() => deleteNode()}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </NotmeButton>
      </div>

      {editing ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {MATH_PRESETS.map((p) => (
              <NotmeButton
                key={p.label}
                variant="secondary"
                size="sm"
                className="h-6 px-2 text-[11px]"
                onClick={() => updateAttributes({ formula: p.formula })}
              >
                {p.label}
              </NotmeButton>
            ))}
          </div>
          <NotmeTextarea
            monospace
            rows={2}
            value={formula}
            onChange={(e) => updateAttributes({ formula: e.target.value })}
            placeholder="Tulis ekspresi LaTeX..."
          />
        </div>
      ) : (
        <div
          className="overflow-x-auto py-2 text-center text-[var(--notme-text-primary)]"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}
    </NodeViewWrapper>
  );
}
