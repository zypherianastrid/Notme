import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { MermaidView } from "../nodes/MermaidView";

export const MermaidNode = Node.create({
  name: "mermaidBlock",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      chart: { default: "flowchart LR\n  Ide --> Prototype --> Beta --> Rilis" },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="mermaid-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "mermaid-block" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MermaidView);
  },
});
