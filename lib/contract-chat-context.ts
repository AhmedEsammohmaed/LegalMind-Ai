export type ChatSource = { id: string; text: string; pageNumber: number | null; startOffset: number; endOffset: number };

const MAX_SOURCES = 10;
const MAX_SOURCE_CHARS = 900;

function pageNumberFor(text: string, offset: number): number | null {
  const markerStart = text.lastIndexOf("[Page ", offset);
  if (markerStart < 0) return null;
  const marker = /^\[Page\s+([0-9]+)\]/u.exec(text.slice(markerStart, offset));
  return marker ? Number(marker[1]) : null;
}

function terms(value: string): string[] {
  return value.toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
}

/** Selects verbatim source passages using lexical overlap; this is not semantic retrieval. */
export function selectContractChatSources(documentText: string, question: string): ChatSource[] {
  const questionTerms = new Set(terms(question));
  const candidates: Array<ChatSource & { score: number }> = [];
  const linePattern = /[^\n]+/gu;
  let match: RegExpExecArray | null;
  while ((match = linePattern.exec(documentText)) !== null) {
    const rawLine = match[0];
    const line = rawLine.trim();
    if (line.length < 20 || /^\[Page\s+\d+\]$/u.test(line)) continue;
    const words = terms(line);
    const score = words.reduce((total, word) => total + (questionTerms.has(word) ? 1 : 0), 0);
    if (score === 0 && candidates.length > 0) continue;
    const startOffset = match.index + rawLine.indexOf(line);
    candidates.push({
      id: "",
      text: line.slice(0, MAX_SOURCE_CHARS),
      pageNumber: pageNumberFor(documentText, startOffset),
      startOffset,
      endOffset: startOffset + Math.min(line.length, MAX_SOURCE_CHARS),
      score,
    });
  }
  const selected = candidates
    .sort((left, right) => right.score - left.score || left.startOffset - right.startOffset)
    .slice(0, MAX_SOURCES)
    .sort((left, right) => left.startOffset - right.startOffset);
  return selected.map((source, index) => ({ ...source, id: `S${index + 1}` }));
}
