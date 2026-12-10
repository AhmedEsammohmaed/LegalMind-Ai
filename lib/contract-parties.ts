export type ContractPartyCandidate = {
  id: string;
  roleLabel: string;
  value: string;
  evidence: string;
  pageNumber: number | null;
  startOffset: number;
  endOffset: number;
};

const PARTY_LABELS = /(?:^|\n)\s*((?:the\s+)?client|freelancer|contractor|service provider|consultant|customer|supplier|العميل|المستقل|المتعاقد|مقدم الخدمة|مقدم الخدمات)\s*[:：]\s*([^\n؛;]{2,160})/giu;
const MAX_PARTIES = 20;

function pageNumberFor(text: string, index: number): number | null {
  const markerStart = text.lastIndexOf("[Page ", index);
  if (markerStart < 0) return null;
  const marker = /^\[Page\s+([0-9]+)\]/u.exec(text.slice(markerStart, index));
  return marker ? Number(marker[1]) : null;
}

/** Returns only names stated after common party labels; it does not infer identity or legal role. */
export function extractPartyCandidates(text: string): ContractPartyCandidate[] {
  const parties: ContractPartyCandidate[] = [];
  PARTY_LABELS.lastIndex = 0;
  for (const match of text.matchAll(PARTY_LABELS)) {
    if (parties.length >= MAX_PARTIES) break;
    const roleLabel = match[1].trim();
    const value = match[2].trim().replace(/[.,]+$/u, "");
    if (!value) continue;
    const startOffset = match.index ?? 0;
    const endOffset = startOffset + match[0].length;
    const id = `party-${startOffset}`;
    if (parties.some((party) => party.value.toLocaleLowerCase() === value.toLocaleLowerCase())) continue;
    parties.push({
      id,
      roleLabel,
      value,
      evidence: match[0].trim().slice(0, 240),
      pageNumber: pageNumberFor(text, startOffset),
      startOffset,
      endOffset,
    });
  }
  return parties;
}
