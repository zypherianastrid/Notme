import { useEffect, useId, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import DOMPurify from "dompurify";
import { Check, Copy, GitBranch, Pencil, Trash2 } from "lucide-react";
import { NotmeButton, NotmeTextarea, notmeToast } from "@/components/ui";

const MERMAID_PRESETS = [
  { label: "Flowchart", chart: "flowchart LR\n  Ide --> Prototype --> Beta --> Rilis" },
  { label: "Sequence", chart: "sequenceDiagram\n  User->>App: Ketik catatan\n  App->>SQLite: Simpan lokal" },
  { label: "State", chart: "stateDiagram-v2\n  [*] --> Draft\n  Draft --> Review\n  Review --> Selesai" },
];

let mermaidInitialized = false;

// [TAHAP-1 F-05] Sanitasi SVG Mermaid berbasis DOMPurify (menolak foreignObject/script/use/handler).
function sanitizeMermaidSvg(rawSvg: string): string {
  return DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ["foreignObject", "script", "iframe", "object", "embed", "use"],
    FORBID_ATTR: ["onload", "onerror", "onclick", "onmouseover", "onfocus", "xlink:href"],
  });
}

export function MermaidView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const chart = String(node.attrs.chart ?? "flowchart LR\n  Ide --> Prototype --> Beta --> Rilis");
  const [editing, setEditing] = useState(false);
  const [svg, setSvg] = useState<string>("");
  const [renderError, setRenderError] = useState<string | null>(null);
  const renderId = useId().replace(/[:]/g, "_");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const mermaidMod = await import("mermaid");
        const mermaid = mermaidMod.default;
        if (!mermaidInitialized) {
          mermaid.initialize({
            startOnLoad: false,
            theme: "neutral",
            securityLevel: "strict",
            flowchart: { htmlLabels: false },
          });
          mermaidInitialized = true;
        }
        const { svg: rendered } = await mermaid.render(`notme_mmd_${renderId}`, chart);
        if (active) {
          setSvg(sanitizeMermaidSvg(rendered));
          setRenderError(null);
        }
      } catch (err) {
        if (active) {
          setRenderError(err instanceof Error ? err.message : "Diagram syntax error");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [chart, renderId]);

  const handleCopy = async () => {
    await navigator.clipboard?.writeText(chart);
    notmeToast.success({ title: "Kode Mermaid disalin" });
  };

  return (
    <NodeViewWrapper
      data-testid="block-mermaid"
      contentEditable={false}
      className="my-3.5 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] px-5 py-4"
    >
      <div className="mb-2.5 flex items-center gap-2 text-xs text-[var(--notme-text-muted)]">
        <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Mermaid</span>
        <span className="flex-1" />
        <NotmeButton
          variant="secondary"
          size="sm"
          leftIcon={<Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          onClick={() => void handleCopy()}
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
          aria-label="Hapus diagram"
          className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
          onClick={() => deleteNode()}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </NotmeButton>
      </div>

      {editing ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {MERMAID_PRESETS.map((p) => (
              <NotmeButton
                key={p.label}
                variant="secondary"
                size="sm"
                className="h-6 px-2 text-[11px]"
                onClick={() => updateAttributes({ chart: p.chart })}
              >
                {p.label}
              </NotmeButton>
            ))}
          </div>
          <NotmeTextarea
            monospace
            rows={4}
            value={chart}
            onChange={(e) => updateAttributes({ chart: e.target.value })}
          />
        </div>
      ) : renderError ? (
        <div className="rounded-[8px] bg-[var(--notme-danger-bg)] p-3 text-xs text-[var(--notme-danger-text)]">
          {renderError}
        </div>
      ) : svg ? (
        <div
          className="flex justify-center overflow-x-auto py-2"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="py-4 text-center text-xs text-[var(--notme-text-muted)]">
          Memuat diagram...
        </div>
      )}
    </NodeViewWrapper>
  );
}
