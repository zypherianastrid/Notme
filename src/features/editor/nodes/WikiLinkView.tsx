import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { NotmeButton } from "@/components/ui";
import { useWorkspaceStore } from "@/stores";

export function WikiLinkView({ node }: NodeViewProps) {
  const pageId = String(node.attrs.pageId ?? "");
  const title = String(node.attrs.title ?? "Untitled");
  const openPageInTab = useWorkspaceStore((s) => s.openPageInTab);

  return (
    <NodeViewWrapper as="span" className="inline-block align-baseline mx-0.5">
      <NotmeButton
        data-testid="wikilink-chip"
        variant="subtle"
        size="sm"
        className="h-6 rounded-full px-2 py-0 text-xs font-medium"
        onClick={() => {
          if (pageId) openPageInTab(pageId, title);
        }}
      >
        [[{title}]]
      </NotmeButton>
    </NodeViewWrapper>
  );
}
