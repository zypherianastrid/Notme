import type { Editor } from "@tiptap/react";
import { TextSelection } from "@tiptap/pm/state";

export function moveTopLevelBlockTx(editor: Editor, direction: -1 | 1): boolean {
  const { state, view } = editor;
  const { $from } = state.selection;
  if ($from.depth < 1) return false;

  const index = $from.index(0);
  const doc = state.doc;
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= doc.childCount) return false;

  const activeNode = doc.child(index);
  const activeStart = $from.before(1);
  const activeEnd = $from.after(1);

  const neighborNode = doc.child(targetIndex);
  const tr = state.tr;

  if (direction === -1) {
    const neighborStart = activeStart - neighborNode.nodeSize;
    tr.delete(activeStart, activeEnd);
    tr.insert(neighborStart, activeNode);
    const nextPos = Math.min(neighborStart + 1, tr.doc.content.size);
    tr.setSelection(TextSelection.near(tr.doc.resolve(nextPos)));
  } else {
    const neighborEnd = activeEnd + neighborNode.nodeSize;
    tr.insert(neighborEnd, activeNode);
    tr.delete(activeStart, activeEnd);
    const movedStart = activeStart + neighborNode.nodeSize;
    const nextPos = Math.min(movedStart + 1, tr.doc.content.size);
    tr.setSelection(TextSelection.near(tr.doc.resolve(nextPos)));
  }

  view.dispatch(tr.scrollIntoView());
  return true;
}

export function duplicateTopLevelBlockTx(editor: Editor): boolean {
  const { state, view } = editor;
  const { $from } = state.selection;
  if ($from.depth < 1) return false;

  const index = $from.index(0);
  const activeNode = state.doc.child(index);
  const insertPos = $from.after(1);
  const cloned = state.schema.nodeFromJSON(activeNode.toJSON());

  const tr = state.tr.insert(insertPos, cloned);
  const nextPos = Math.min(insertPos + 1, tr.doc.content.size);
  tr.setSelection(TextSelection.near(tr.doc.resolve(nextPos)));
  view.dispatch(tr.scrollIntoView());
  return true;
}
