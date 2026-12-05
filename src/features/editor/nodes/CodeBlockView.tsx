import { useEffect, useState } from "react";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import type { HighlighterCore, LanguageRegistration } from "shiki/core";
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

type LangModule = { default: LanguageRegistration | LanguageRegistration[] };

const SHIKI_LANG_LOADERS: Record<string, () => Promise<LangModule>> = {
  rust: () => import("shiki/langs/rust.mjs") as Promise<LangModule>,
  typescript: () => import("shiki/langs/typescript.mjs") as Promise<LangModule>,
  javascript: () => import("shiki/langs/javascript.mjs") as Promise<LangModule>,
  python: () => import("shiki/langs/python.mjs") as Promise<LangModule>,
  sql: () => import("shiki/langs/sql.mjs") as Promise<LangModule>,
  json: () => import("shiki/langs/json.mjs") as Promise<LangModule>,
  html: () => import("shiki/langs/html.mjs") as Promise<LangModule>,
  css: () => import("shiki/langs/css.mjs") as Promise<LangModule>,
  bash: () => import("shiki/langs/bash.mjs") as Promise<LangModule>,
  yaml: () => import("shiki/langs/yaml.mjs") as Promise<LangModule>,
};

let shikiCorePromise: Promise<HighlighterCore> | null = null;
const loadedLangPromises = new Map<string, Promise<void>>();

async function getNotmeShikiHighlighter(lang: string): Promise<HighlighterCore> {
  if (!shikiCorePromise) {
    shikiCorePromise = Promise.all([
      import("shiki/core"),
      import("shiki/engine/javascript"),
      import("shiki/themes/github-dark.mjs"),
    ]).then(([core, engineMod, themeMod]) =>
      core.createHighlighterCore({
        themes: [themeMod.default],
        langs: [],
        engine: engineMod.createJavaScriptRegexEngine(),
      })
    );
  }
  const highlighter = await shikiCorePromise;
  const loader = SHIKI_LANG_LOADERS[lang];
  if (loader && !highlighter.getLoadedLanguages().includes(lang)) {
    let pending = loadedLangPromises.get(lang);
    if (!pending) {
      pending = loader().then((mod) => highlighter.loadLanguage(mod.default));
      loadedLangPromises.set(lang, pending);
    }
    await pending;
  }
  return highlighter;
}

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
          const highlighter = await getNotmeShikiHighlighter(language);
          const safeLang = highlighter.getLoadedLanguages().includes(language) ? language : "text";
          const html = highlighter.codeToHtml(codeText || " ", {
            lang: safeLang,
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

      <div
        className="overflow-x-auto px-4 py-3 font-mono text-[13px] leading-[1.7]"
        style={{ tabSize: 2 }}
      >
        <div className="relative w-max min-w-full">
          {highlighted && (
            <div
              aria-hidden="true"
              className="pointer-events-none select-none [&>pre]:!m-0 [&>pre]:!bg-transparent [&>pre]:!p-0 [&>pre]:!font-mono [&>pre]:!text-[13px] [&>pre]:!leading-[1.7] [&>pre]:!whitespace-pre"
              dangerouslySetInnerHTML={{ __html: highlighted }}
            />
          )}
          <pre
            className={`${
              highlighted ? "absolute inset-0 z-10 text-transparent caret-white" : "relative z-10 text-[var(--notme-text-code)]"
            } m-0 bg-transparent whitespace-pre font-mono text-[13px] leading-[1.7]`}
          >
            <NodeViewContent as="code" className="outline-none" />
          </pre>
        </div>
      </div>
    </NodeViewWrapper>
  );
}
