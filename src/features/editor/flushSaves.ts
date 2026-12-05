export const activeFlushHandlers = new Set<() => Promise<void>>();

export async function flushAllPendingEditorSaves(): Promise<void> {
  await Promise.allSettled(Array.from(activeFlushHandlers).map((fn) => fn()));
}
