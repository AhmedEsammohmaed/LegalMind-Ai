export type ContractJurisdictionTerm = {
  id: string;
  type: "governing-law" | "forum";
  value: string;
  evidence: string;
  pageNumber: number | null;
  startOffset: number;
  endOffset: number;
  possibleConflict: boolean;
};

const MAX_TERMS = 20;
const patterns: Array<{ type: ContractJurisdictionTerm["type"]; expression: RegExp }> = [
  {
    type: "governing-law",
    expression: /(?:governed\s+by\s+(?:the\s+)?laws?\s+of|laws?\s+of|يخضع\s+(?:هذا\s+)?(?:العقد|الاتفاق|الاتفاقية)\s+لقوانين|تخضع\s+(?:هذه\s+)?(?:الاتفاقية|العلاقة)\s+لقوانين|القانون\s+الحاكم\s*[:：])\s*[^.;؛\n]{2,140}/giu,
  },
  {
    type: "forum",
    expression: /(?:(?:exclusive\s+)?jurisdiction\s+of\s+(?:the\s+)?courts?\s+of|courts?\s+of|محاكم\s+(?:مدينة\s+)?|تختص\s+محاكم\s+|الاختصاص\s+(?:القضائي\s+)?لمحاكم\s*[:：]?)\s*[^.;؛\n]{2,140}/giu,
  },
];

function pageNumberFor(text: string, index: number): number | null {
  const markerStart = text.lastIndexOf("[Page ", index);
  if (markerStart < 0) return null;
  const marker = /^\[Page\s+([0-9]+)\]/u.exec(text.slice(markerStart, index));
  return marker ? Number(marker[1]) : null;
}

/** Extracts explicit governing-law and court wording without determining applicability. */
export function extractContractJurisdictionTerms(text: string): ContractJurisdictionTerm[] {
  const results: ContractJurisdictionTerm[] = [];
  for (const { type, expression } of patterns) {
    expression.lastIndex = 0;
    for (const match of text.matchAll(expression)) {
      const value = match[0].trim();
      const startOffset = match.index ?? 0;
      results.push({
        id: `${type}-${startOffset}`,
        type,
        value,
        evidence: value,
        pageNumber: pageNumberFor(text, startOffset),
        startOffset,
        endOffset: startOffset + match[0].length,
        possibleConflict: false,
      });
      if (results.length >= MAX_TERMS) break;
    }
  }
  const valuesByType = new Map<ContractJurisdictionTerm["type"], Set<string>>();
  for (const term of results) {
    const normalized = term.value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const values = valuesByType.get(term.type) ?? new Set<string>();
    values.add(normalized);
    valuesByType.set(term.type, values);
  }
  return results
    .map((term) => ({ ...term, possibleConflict: (valuesByType.get(term.type)?.size ?? 0) > 1 }))
    .sort((left, right) => left.startOffset - right.startOffset);
}
