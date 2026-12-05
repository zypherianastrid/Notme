import { Mark, mergeAttributes } from "@tiptap/core";

export interface TextColorOptions {
  HTMLAttributes: Record<string, string>;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    textColor: {
      setTextColor: (color: string | null) => ReturnType;
      setHighlightColor: (backgroundColor: string | null) => ReturnType;
      clearTextColors: () => ReturnType;
    };
  }
}

export const TextColorMark = Mark.create<TextColorOptions>({
  name: "textColor",

  addOptions() {
    return {
      HTMLAttributes: {},
    };
  },

  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (el) => (el as HTMLElement).style.color || null,
        renderHTML: (attrs) => (attrs.color ? { style: `color: ${attrs.color}` } : {}),
      },
      backgroundColor: {
        default: null,
        parseHTML: (el) => (el as HTMLElement).style.backgroundColor || null,
        renderHTML: (attrs) =>
          attrs.backgroundColor
            ? {
                style: `background-color: ${attrs.backgroundColor}; padding: 1px 4px; border-radius: 4px;`,
              }
            : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-notme-color]" }];
  },

  renderHTML({ HTMLAttributes }) {
    const parts: string[] = [];
    if (HTMLAttributes.color) parts.push(`color: ${HTMLAttributes.color}`);
    if (HTMLAttributes.backgroundColor) {
      parts.push(`background-color: ${HTMLAttributes.backgroundColor}`);
      parts.push("padding: 1px 4px");
      parts.push("border-radius: 4px");
    }
    const { color: _c, backgroundColor: _b, style: _s, ...rest } = HTMLAttributes;
    return [
      "span",
      mergeAttributes(this.options.HTMLAttributes, rest, {
        "data-notme-color": "1",
        ...(parts.length > 0 ? { style: parts.join("; ") } : {}),
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setTextColor:
        (color) =>
        ({ commands }) => {
          if (!color) return commands.unsetMark(this.name);
          return commands.setMark(this.name, { color });
        },
      setHighlightColor:
        (backgroundColor) =>
        ({ commands }) => {
          if (!backgroundColor) return commands.unsetMark(this.name);
          return commands.setMark(this.name, { backgroundColor });
        },
      clearTextColors:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});
