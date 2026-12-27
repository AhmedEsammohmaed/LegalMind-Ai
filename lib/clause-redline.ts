export type RedlinePart = { text: string; changed: boolean };
export type ClauseRedline = { original: RedlinePart[]; proposed: RedlinePart[] };

/** Compare words and whitespace while preserving the exact text on both sides. */
export function compareClauseText(original: string, proposed: string): ClauseRedline {
  const left = original.match(/\s+|[^\s]+/gu) ?? [];
  const right = proposed.match(/\s+|[^\s]+/gu) ?? [];
  // Bound the comparison for unusually long drafts.
  if (left.length > 800 || right.length > 800) {
    return { original: [{ text: original, changed: original !== proposed }], proposed: [{ text: proposed, changed: original !== proposed }] };
  }
  const rows = Array.from({ length: left.length + 1 }, () => new Uint16Array(right.length + 1));
  for (let i = left.length - 1; i >= 0; i--) {
    for (let j = right.length - 1; j >= 0; j--) {
      rows[i][j] = left[i] === right[j] ? rows[i + 1][j + 1] + 1 : Math.max(rows[i + 1][j], rows[i][j + 1]);
    }
  }
  const oldParts: RedlinePart[] = [];
  const newParts: RedlinePart[] = [];
  function append(parts: RedlinePart[], text: string, changed: boolean) {
    const last = parts[parts.length - 1];
    if (last && last.changed === changed) last.text += text;
    else parts.push({ text, changed });
  }
  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      append(oldParts, left[i++], false);
      append(newParts, right[j++], false);
    } else if (i < left.length && (j === right.length || rows[i + 1][j] >= rows[i][j + 1])) {
      append(oldParts, left[i++], true);
    } else {
      append(newParts, right[j++], true);
    }
  }
  return { original: oldParts, proposed: newParts };
}

export type ClauseSuggestion = {
  originalClause: string;
  proposedClause: string;
  rationale: string;
  tradeoffs: string;
  unresolvedQuestions: string[];
  disclaimer: string;
  references?: Array<{ id: string; citation: string; url: string; kind: string; checkedOn: string }>;
};
