import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export interface FindHighlightState {
  query: string;
  activeIndex: number;
}

export const findHighlightPluginKey = new PluginKey<FindHighlightState>("notmeFindHighlight");

function buildDecorations(stateDoc: Parameters<typeof DecorationSet.create>[0], pluginState: FindHighlightState): DecorationSet {
  const needle = pluginState.query.trim().toLowerCase();
  if (!needle) return DecorationSet.empty;

  const ranges: { from: number; to: number }[] = [];
  stateDoc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    const lower = node.text.toLowerCase();
    let idx = lower.indexOf(needle);
    while (idx !== -1) {
      ranges.push({ from: pos + idx, to: pos + idx + needle.length });
      idx = lower.indexOf(needle, idx + needle.length);
    }
  });

  if (ranges.length === 0) return DecorationSet.empty;
  const clampedActive = ((pluginState.activeIndex % ranges.length) + ranges.length) % ranges.length;

  const decorations = ranges.map((r, idx) =>
    Decoration.inline(r.from, r.to, {
      class:
        idx === clampedActive
          ? "notme-find-match notme-find-match-active"
          : "notme-find-match",
      "data-testid": idx === clampedActive ? "find-match-active" : "find-match-highlight",
    })
  );

  return DecorationSet.create(stateDoc, decorations);
}

export const FindHighlightExtension = Extension.create({
  name: "findHighlight",

  addProseMirrorPlugins() {
    return [
      new Plugin<FindHighlightState>({
        key: findHighlightPluginKey,
        state: {
          init: () => ({ query: "", activeIndex: 0 }),
          apply: (tr, value) => {
            const meta = tr.getMeta(findHighlightPluginKey) as Partial<FindHighlightState> | undefined;
            if (meta) {
              return {
                query: meta.query ?? value.query,
                activeIndex: meta.activeIndex ?? value.activeIndex,
              };
            }
            return value;
          },
        },
        props: {
          decorations(state) {
            const pluginState = findHighlightPluginKey.getState(state);
            if (!pluginState) return DecorationSet.empty;
            return buildDecorations(state.doc, pluginState);
          },
        },
      }),
    ];
  },
});
