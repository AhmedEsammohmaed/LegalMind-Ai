import type { Jurisdiction } from "@/lib/legal-sources";
import { PROVISION_SNAPSHOTS } from "@/lib/legal-provision-snapshots";
import { LEGAL_CORPUS } from "@/lib/legal-corpus";
import sourceRegistry from "@/knowledge/legal-source-registry.json";

export type LegalSourceMetadata = {
  id: string;
  title: string;
  jurisdiction: Exclude<Jurisdiction, "I’m not sure">;
  issuingAuthority: string;
  primaryUrl: string;
  statusUrl: string;
  publicationDate: string;
  effectiveFrom: string;
  status: string;
  checkedOn: string;
  versionDescription: string;
  territorialScope: string;
  reviewStatus: "pending-counsel-review" | "counsel-reviewed";
};

export const LEGAL_SOURCE_REGISTRY = sourceRegistry as LegalSourceMetadata[];

export type RagPassage = {
  id: string;
  text: string;
  pageNumber: number | null;
  startOffset: number;
  endOffset: number;
};

export type LegalPassage = {
  id: string;
  citation: string;
  url: string;
  jurisdiction: Exclude<Jurisdiction, "I’m not sure">;
  kind: "curated-summary" | "official-excerpt";
  text: string;
  checkedOn: string;
  caveat: string;
  sourceVersion?: string;
  effectiveFrom?: string;
  topic?: string;
  searchTerms?: string;
  sourceId?: string;
  sourceMetadata?: LegalSourceMetadata;
};

const groups = [
  ["payment", "pay", "fees", "invoice", "remuneration", "سداد", "دفع", "أتعاب", "فاتورة", "الأجر"],
  ["termination", "terminate", "cancel", "cancellation", "إنهاء", "فسخ", "إلغاء"],
  ["liability", "indemnity", "damages", "مسؤولية", "مسئولية", "تعويض"],
  ["ownership", "copyright", "license", "intellectual", "ملكية", "فكرية", "مؤلف", "ترخيص"],
  ["privacy", "data", "personal", "بيانات", "خصوصية", "شخصية"],
  ["scope", "services", "deliverables", "work", "نطاق", "خدمات", "مخرجات", "عمل"],
  ["deadline", "delay", "due", "وقت", "مهلة", "تأخير", "موعد"],
  ["amendment", "amend", "change", "تعديل", "تغيير"],
  ["confidentiality", "confidential", "secret", "سرية", "سري"],
];
const stop = new Set(["the", "and", "for", "that", "this", "what", "when", "does", "are", "with", "from", "how", "can", "contract", "هل", "في", "من", "على", "ما", "هو", "العقد"]);
const passageTokenCache = new Map<string, string[]>();

function tokenize(text: string): string[] {
  return (text.toLowerCase().normalize("NFKC").replace(/[\u064B-\u065F\u0670ـ]/gu, "")
    .replace(/[أإآٱ]/gu, "ا").replace(/ى/gu, "ي").match(/[\p{L}\p{N}]+/gu) ?? [])
    .map((word) => /^ال[\u0600-\u06ff]{3,}$/u.test(word) ? word.slice(2) : word)
    .filter((word) => word.length > 1 && !stop.has(word));
}

function queryTokens(query: string): string[] {
  const tokens = new Set(tokenize(query));
  for (const group of groups) {
    const variants = group.flatMap(tokenize);
    if (variants.some((word) => tokens.has(word))) variants.forEach((word) => tokens.add(word));
  }
  return [...tokens];
}

/** BM25 ranking over a bounded collection. Zero overlap returns no passages. */
export function rankPassages<T extends { text: string }>(items: T[], query: string, limit: number): T[] {
  const terms = queryTokens(query);
  const docs = items.map((item, index) => {
    let words = passageTokenCache.get(item.text);
    if (!words) {
      words = tokenize(item.text);
      if (passageTokenCache.size >= 512) passageTokenCache.delete(passageTokenCache.keys().next().value as string);
      passageTokenCache.set(item.text, words);
    }
    const counts = new Map<string, number>();
    for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
    return { item, index, length: words.length, counts };
  });
  if (!docs.length || !terms.length || limit <= 0) return [];
  const average = docs.reduce((sum, doc) => sum + doc.length, 0) / docs.length || 1;
  const frequencies = new Map(terms.map((term) => [term, docs.filter((doc) => doc.counts.has(term)).length]));
  return docs.map((doc) => {
    let score = 0;
    for (const term of terms) {
      const tf = doc.counts.get(term) ?? 0;
      if (!tf) continue;
      const df = frequencies.get(term) ?? 0;
      const idf = Math.log(1 + (docs.length - df + 0.5) / (df + 0.5));
      score += idf * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * doc.length / average));
    }
    return { ...doc, score };
  }).filter((doc) => doc.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, Math.floor(limit)).map((doc) => doc.item);
}

/** Split without losing offsets or crossing PDF page markers. */
export function chunkContract(text: string): Omit<RagPassage, "id">[] {
  const chunks: Omit<RagPassage, "id">[] = [];
  const markers = [...text.matchAll(/^\[Page\s+(\d+)\][ \t]*$/gmu)];
  const regions = [{ start: 0, page: null as number | null },
    ...markers.map((m) => ({ start: m.index! + m[0].length, page: Number(m[1]) }))];
  for (let i = 0; i < regions.length; i++) {
    const region = regions[i];
    const end = i + 1 < regions.length ? markers[i]?.index ?? text.length : text.length;
    let cursor = region.start;
    while (cursor < end) {
      while (cursor < end && /\s/u.test(text[cursor])) cursor++;
      if (cursor >= end) break;
      let stopAt = Math.min(cursor + 900, end);
      if (stopAt < end) {
        const boundary = text.lastIndexOf("\n", stopAt);
        if (boundary > cursor + 400) stopAt = boundary;
        else {
          const space = text.lastIndexOf(" ", stopAt);
          if (space > cursor + 400) stopAt = space;
        }
      }
      let trimmedEnd = stopAt;
      while (trimmedEnd > cursor && /\s/u.test(text[trimmedEnd - 1])) trimmedEnd--;
      if (trimmedEnd > cursor) chunks.push({ text: text.slice(cursor, trimmedEnd), pageNumber: region.page, startOffset: cursor, endOffset: trimmedEnd });
      cursor = stopAt;
    }
  }
  return chunks;
}

export function retrieveContractPassages(text: string, query: string, limit = 6): RagPassage[] {
  const chunks = chunkContract(text);
  const ranked = rankPassages(chunks, query, limit);
  const selected = ranked.length ? ranked
    : /\b(summary|summarize|summarise|overview)\b|ملخص|لخص|تلخيص/u.test(query.toLowerCase())
      ? chunks.slice(0, limit) : [];
  return selected
    .map((passage, index) => ({ ...passage, id: `S${index + 1}` }));
}

const importedIds = new Set(LEGAL_CORPUS.map((s) => s.id));
const LEGAL_PASSAGES: LegalPassage[] = [
  ...LEGAL_CORPUS.map((passage) => ({
    ...passage,
    sourceMetadata: LEGAL_SOURCE_REGISTRY.find((source) => source.id === passage.sourceId),
  })),
  ...PROVISION_SNAPSHOTS.filter((s) => !importedIds.has(s.id)).map((s) => ({
    id: s.id, citation: s.citation, url: s.officialUrl, jurisdiction: s.jurisdiction,
    kind: s.snapshotType, text: s.text, checkedOn: s.checkedOn, caveat: s.territorialCaveat,
    topic: s.topicId, sourceId: s.sourceId,
    sourceMetadata: LEGAL_SOURCE_REGISTRY.find((source) => source.id === s.sourceId),
  })),
];

export function retrieveLegalPassages(query: string, jurisdiction: Jurisdiction, limit = 4): LegalPassage[] {
  if (jurisdiction === "I’m not sure" || !query.trim()) return [];
  return rankPassages(LEGAL_PASSAGES.filter((s) => s.jurisdiction === jurisdiction)
    .map((s) => ({ ...s, text: s.text, searchText: `${s.text} ${s.citation} ${s.caveat} ${(s.topic ?? "").replace(/-/gu, " ")} ${s.searchTerms ?? ""}` }))
    .map((s) => ({ ...s, passageText: s.text, text: s.searchText })), query, limit)
    .map((s) => ({
      id: s.id, citation: s.citation, url: s.url, jurisdiction: s.jurisdiction,
      kind: s.kind, text: s.passageText, checkedOn: s.checkedOn, caveat: s.caveat,
      sourceVersion: s.sourceVersion, effectiveFrom: s.effectiveFrom,
      sourceId: s.sourceId, sourceMetadata: s.sourceMetadata,
    }));
}

/** Check reference identifiers only. This does not verify the meaning of a claim. */
export function unknownCitationLabels(answer: string, allowed: string[]): string[] {
  const known = new Set(allowed);
  return [...new Set([...answer.matchAll(/\[([SL]\d+)\]/gu)].map((match) => match[1]))]
    .filter((label) => !known.has(label));
}
