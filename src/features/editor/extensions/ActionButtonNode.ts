import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ActionButtonView } from "../nodes/ActionButtonView";

export const ActionButtonNode = Node.create({
  name: "actionButton",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      label: { default: "Tambah Tugas Baru" },
      action: { default: "add_todo" },
      payload: { default: "Item tugas cepat" },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="action-button"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "action-button" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ActionButtonView);
  },
});
