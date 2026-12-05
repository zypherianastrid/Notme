import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ColumnsView } from "../nodes/ColumnsView";

export const ColumnsNode = Node.create({
  name: "columnsBlock",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      cols: { default: 2 },
      titles: {
        default: ["Kolom 1", "Kolom 2", "Kolom 3", "Kolom 4"],
      },
      items: {
        default: ["Catatan utama...", "Ringkasan..."],
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="columns-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "columns-block" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ColumnsView);
  },
});
