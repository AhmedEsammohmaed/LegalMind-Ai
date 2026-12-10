export type ContractSection = {
  id: string;
  title: string;
  evidence: string;
  pageNumber: number | null;
  startOffset: number;
  endOffset: number;
};

const MAX_SECTIONS = 40;
const MAX_SECTION_LENGTH = 12_000;

function pageNumberFor(text: string, offset: number): number | null {
  const markerStart = text.lastIndexOf("[Page ", offset);
  if (markerStart < 0) return null;
  const marker = /^\[Page\s+([0-9]+)\]\s*$/mu.exec(text.slice(markerStart, offset));
  return marker ? Number(marker[1]) : null;
}

function isSectionHeading(line: string): boolean {
  const value = line.trim();
  if (!value || value.length > 120 || value.length < 3) return false;
  if (/^\d{1,2}[.)-]\s+\S/u.test(value)) return true;
  if (/^[٠-٩]{1,2}[.)-]\s+\S/u.test(value)) return true;
  if (/^(?:section|clause|article)\s+\d{1,2}\b/i.test(value)) return true;
  if (/^(?:البند|المادة|القسم)\s*[٠-٩0-9]{1,2}\b/u.test(value)) return true;
  return false;
}

export function extractContractSections(text: string): ContractSection[] {
  const headings: Array<{ title: string; start: number; contentStart: number }> = [];
  const linePattern = /[^\n]*(?:\n|$)/gu;
  let match: RegExpExecArray | null;
  while ((match = linePattern.exec(text)) !== null) {
    if (!match[0]) break;
    const line = match[0].replace(/\r?\n$/u, "");
    if (isSectionHeading(line)) {
      headings.push({ title: line.trim(), start: match.index, contentStart: match.index + match[0].length });
      if (headings.length >= MAX_SECTIONS + 1) break;
    }
  }

  return headings.slice(0, MAX_SECTIONS).map((heading, index) => {
    const end = headings[index + 1]?.start ?? text.length;
    const sectionText = text.slice(heading.contentStart, end).trim();
    return {
      id: `section-${heading.start}`,
      title: heading.title,
      evidence: `${heading.title}${sectionText ? `\n${sectionText}` : ""}`.slice(0, MAX_SECTION_LENGTH),
      pageNumber: pageNumberFor(text, heading.start),
      startOffset: heading.start,
      endOffset: Math.min(end, heading.start + MAX_SECTION_LENGTH),
    };
  });
}
