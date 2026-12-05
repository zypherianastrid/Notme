import { useEffect, useState } from "react";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { Check, Copy } from "lucide-react";
import { NotmeButton, NotmeSelect, notmeToast } from "@/components/ui";

const LANGUAGES = [
  { value: "rust", label: "Rust" },
  { value: "typescript", label: "TypeScript" },
  { value: "javascript", label: "JavaScript" },
  { value: "python", label: "Python" },
  { value: "sql", label: "SQL" },
  { value: "json", label: "JSON" },
  { value: "html", label: "HTML" },
  { value: "css", label: "CSS" },
  { value: "bash", label: "Bash" },
  { value: "yaml", label: "YAML" },
];

export function CodeBlockView({ node, updateAttributes }: NodeViewProps) {
  const language = String(node.attrs.language || "rust");
  const codeText = node.textContent;
  const [copied, setCopied] = useState(false);
  const [highlighted, setHighlighted] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // [OPTIMASI-#8] Debounce 120ms agar syntax highlighting Shiki tidak menumpuk saat mengetik cepat
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const { codeToHtml } = await import("shiki");
          const html = await codeToHtml(codeText || " ", {
            lang: language,
            theme: "github-dark",
          });
          if (active) setHighlighted(html);
        } catch {
          if (active) setHighlighted(null);
        }
      })();
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [codeText, language]);

  const handleCopy = async () => {
    await navigator.clipboard?.writeText(codeText);
    setCopied(true);
    notmeToast.success({ title: "Kode disalin" });
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <NodeViewWrapper
      data-testid="block-code"
      className="my-3.5 overflow-hidden rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-code)] text-[var(--notme-text-code)]"
    >
      <div
        contentEditable={false}
        className="flex items-center justify-between border-b border-white/10 px-3.5 py-2 text-xs text-[var(--notme-text-code-muted)]"
      >
        <div className="w-32">
          <NotmeSelect
            value={language}
            onValueChange={(val) => updateAttributes({ language: val })}
            options={LANGUAGES}
          />
        </div>

        <NotmeButton
          variant="ghost"
          size="sm"
          className="h-7 text-xs text-[var(--notme-text-code-muted)] hover:bg-white/10 hover:text-white"
          leftIcon={
            copied ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )
          }
          onClick={() => void handleCopy()}
        >
          {copied ? "Tersalin" : "Copy"}
        </NotmeButton>
      </div>

      <div className="relative px-4 py-3 font-mono text-[13px] leading-[1.7]">
        {highlighted && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden px-4 py-3 [&>pre]:!m-0 [&>pre]:!bg-transparent [&>pre]:!p-0 [&>pre]:!font-mono [&>pre]:!text-[13px] [&>pre]:!leading-[1.7]"
            dangerouslySetInnerHTML={{ __html: highlighted }}
          />
        )}
        <pre
          className={`relative z-10 m-0 overflow-x-auto bg-transparent font-mono text-[13px] leading-[1.7] ${
            highlighted ? "text-transparent caret-white" : "text-[var(--notme-text-code)]"
          }`}
        >
          <NodeViewContent as="code" className="outline-none" />
        </pre>
      </div>
    </NodeViewWrapper>
  );
}
