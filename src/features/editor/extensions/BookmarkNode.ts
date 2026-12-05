import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { BookmarkView } from "../nodes/BookmarkView";

export const BookmarkNode = Node.create({
  name: "bookmarkBlock",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      title: { default: "Referensi Dokumen Lokal" },
      url: { default: "notme://local-note" },
      caption: { default: "Tersimpan luring untuk referensi cepat." },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="bookmark-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "bookmark-block" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(BookmarkView);
  },
});
