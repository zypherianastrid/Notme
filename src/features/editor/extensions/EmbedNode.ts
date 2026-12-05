import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { EmbedView } from "../nodes/EmbedView";

export const EmbedNode = Node.create({
  name: "embedBlock",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      mode: { default: "attachment" },
      url: { default: "" },
      label: { default: "Synced Block" },
      syncKey: { default: "sync-utama" },
      caption: { default: "" },
      width: { default: "full" },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="embed-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "embed-block" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(EmbedView);
  },
});
