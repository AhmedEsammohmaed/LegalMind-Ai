export type ContractChange = { kind: "same" | "added" | "removed"; text: string };

const MAX_COMPARE_LINES = 1200;

/** A bounded exact-line diff for reviewable contract revisions. */
export function compareContractVersions(originalText: string, revisedText: string): ContractChange[] {
  const original = originalText.replace(/\r\n/gu, "\n").split("\n").map((line) => line.trim()).filter(Boolean);
  const revised = revisedText.replace(/\r\n/gu, "\n").split("\n").map((line) => line.trim()).filter(Boolean);
  if (original.length > MAX_COMPARE_LINES || revised.length > MAX_COMPARE_LINES) {
    throw new Error(`This comparison supports up to ${MAX_COMPARE_LINES} non-empty lines per version. Compare shorter sections.`);
  }
  const rows = Array.from({ length: original.length + 1 }, () => new Uint16Array(revised.length + 1));
  for (let i = original.length - 1; i >= 0; i -= 1) {
    for (let j = revised.length - 1; j >= 0; j -= 1) {
      rows[i][j] = original[i] === revised[j] ? rows[i + 1][j + 1] + 1 : Math.max(rows[i + 1][j], rows[i][j + 1]);
    }
  }
  const changes: ContractChange[] = [];
  const add = (kind: ContractChange["kind"], text: string) => {
    const last = changes[changes.length - 1];
    if (last?.kind === kind) last.text += `\n${text}`;
    else changes.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  while (i < original.length || j < revised.length) {
    if (i < original.length && j < revised.length && original[i] === revised[j]) {
      add("same", original[i]); i += 1; j += 1;
    } else if (i < original.length && (j === revised.length || rows[i + 1][j] >= rows[i][j + 1])) {
      add("removed", original[i]); i += 1;
    } else {
      add("added", revised[j]); j += 1;
    }
  }
  return changes;
}
