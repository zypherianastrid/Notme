export interface DiffLine {
  kind: "removed" | "added" | "same";
  text: string;
}

function splitCleanLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

/**
 * Computes an ordered line diff using Longest Common Subsequence (LCS)
 * after trimming matching leading/trailing lines. Guards huge inputs by capping DP matrix size.
 */
export function buildLineDiff(snapshotText: string, currentText: string): DiffLine[] {
  const oldLines = splitCleanLines(snapshotText);
  const newLines = splitCleanLines(currentText);

  let start = 0;
  while (start < oldLines.length && start < newLines.length && oldLines[start] === newLines[start]) {
    start++;
  }

  let oldEnd = oldLines.length;
  let newEnd = newLines.length;
  while (oldEnd > start && newEnd > start && oldLines[oldEnd - 1] === newLines[newEnd - 1]) {
    oldEnd--;
    newEnd--;
  }

  const prefix: DiffLine[] = oldLines.slice(0, start).map((text) => ({ kind: "same", text }));
  const suffix: DiffLine[] = oldLines.slice(oldEnd).map((text) => ({ kind: "same", text }));

  const a = oldLines.slice(start, oldEnd);
  const b = newLines.slice(start, newEnd);
  const m = a.length;
  const n = b.length;

  if (m === 0 && n === 0) {
    return [...prefix, ...suffix];
  }
  if (m === 0) {
    return [...prefix, ...b.map((text): DiffLine => ({ kind: "added", text })), ...suffix];
  }
  if (n === 0) {
    return [...prefix, ...a.map((text): DiffLine => ({ kind: "removed", text })), ...suffix];
  }

  // Guard against quadratic memory/CPU explosion on extraordinarily large snapshots (> ~500x500 diff region)
  if (m * n > 250_000) {
    const mid: DiffLine[] = [
      ...a.map((text): DiffLine => ({ kind: "removed", text })),
      ...b.map((text): DiffLine => ({ kind: "added", text })),
    ];
    return [...prefix, ...mid, ...suffix];
  }

  const dp = new Int32Array((m + 1) * (n + 1));
  const cols = n + 1;
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i * cols + j] = dp[(i + 1) * cols + (j + 1)] + 1;
      } else {
        const down = dp[(i + 1) * cols + j];
        const right = dp[i * cols + (j + 1)];
        dp[i * cols + j] = down >= right ? down : right;
      }
    }
  }

  const mid: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      mid.push({ kind: "same", text: a[i] });
      i++;
      j++;
    } else if (dp[(i + 1) * cols + j] >= dp[i * cols + (j + 1)]) {
      mid.push({ kind: "removed", text: a[i] });
      i++;
    } else {
      mid.push({ kind: "added", text: b[j] });
      j++;
    }
  }
  while (i < m) {
    mid.push({ kind: "removed", text: a[i++] });
  }
  while (j < n) {
    mid.push({ kind: "added", text: b[j++] });
  }

  return [...prefix, ...mid, ...suffix];
}
