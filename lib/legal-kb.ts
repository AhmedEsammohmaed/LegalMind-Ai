import { getLegalReferences, getLegalSourceCoverage, Jurisdiction, LEGAL_SOURCE_CATALOG_VERSION } from "@/lib/legal-sources";

export type LegalKbMatch = {
  topicId: string;
  jurisdiction: string;
  sourceId: string;
  title: string;
  citation: string;
  url: string;
  checkedOn: string;
  versionStatus: string;
  summary: string;
  fullTextRetrieved: false;
};

const TOPIC_KEYWORDS: Array<{ topicId: string; keywords: string[] }> = [
  { topicId: "payment-timing", keywords: ["payment", "pay", "invoice", "fee", "salary", "wage", "دفع", "سداد", "مبلغ", "أتعاب", "فاتورة", "راتب"] },
  { topicId: "payment-contingent", keywords: ["acceptance", "approval", "milestone", "contingent", "قبول", "موافقة", "اعتماد", "مرحلة"] },
  { topicId: "scope", keywords: ["scope", "deliverable", "work", "services", "نطاق", "عمل", "خدمات", "مخرجات"] },
  { topicId: "deadlines", keywords: ["deadline", "delay", "late", "delivery", "موعد", "تأخير", "تسليم", "مهلة"] },
  { topicId: "termination", keywords: ["terminate", "termination", "cancel", "notice", "end", "إنهاء", "فسخ", "إخطار", "إلغاء"] },
  { topicId: "ownership", keywords: ["ip", "intellectual property", "copyright", "ownership", "license", "ملكية", "فكرية", "حقوق", "ترخيص", "مؤلف"] },
  { topicId: "liability", keywords: ["liability", "indemnity", "damages", "compensation", "مسؤولية", "تعويض", "ضرر"] },
  { topicId: "confidentiality", keywords: ["confidential", "nda", "secret", "disclosure", "سرية", "سري", "إفصاح"] },
  { topicId: "data-protection", keywords: ["data", "privacy", "personal data", "gdpr", "بيانات", "خصوصية", "شخصية"] },
  { topicId: "force-majeure", keywords: ["force majeure", "emergency", "قوة قاهرة", "ظروف طارئة"] },
  { topicId: "warranties", keywords: ["warranty", "guarantee", "defect", "ضمان", "عيب", "جودة"] },
  { topicId: "subcontracting", keywords: ["subcontract", "delegate", "تعاقد من الباطن", "باطن"] },
  { topicId: "amendments", keywords: ["amend", "modification", "change", "تعديل", "تغيير"] },
  { topicId: "late-payment", keywords: ["late payment", "interest", "overdue", "تأخير في الدفع", "فوائد", "متأخر"] },
];

/**
 * Retrieves curated, versioned legal source metadata matching a user query.
 * Deliberately marks fullTextRetrieved=false so downstream AI never claims
 * unverified statute text was retrieved.
 */
export function retrieveLegalKbContext(query: string, jurisdiction: Jurisdiction = "Egypt", limit = 4): LegalKbMatch[] {
  const normalized = query.toLocaleLowerCase();
  const matchedTopics = TOPIC_KEYWORDS
    .filter(({ keywords }) => keywords.some((kw) => normalized.includes(kw)))
    .map((item) => item.topicId);

  if (matchedTopics.length === 0) return [];
  const refs = getLegalReferences(jurisdiction, matchedTopics);
  const out: LegalKbMatch[] = [];
  for (const item of refs) {
    for (const ref of item.references) {
      if (out.some((existing) => existing.sourceId === ref.sourceId && existing.citation === ref.citation)) continue;
      out.push({
        topicId: item.findingId,
        jurisdiction,
        sourceId: ref.sourceId,
        title: ref.title,
        citation: ref.citation,
        url: ref.url,
        checkedOn: ref.checkedOn,
        versionStatus: ref.versionStatus,
        summary: ref.note,
        fullTextRetrieved: false,
      });
      if (out.length >= limit) return out;
    }
  }
  return out;
}

export function getLegalKbStats() {
  const coverage = getLegalSourceCoverage();
  return {
    catalogVersion: LEGAL_SOURCE_CATALOG_VERSION,
    totalTopics: coverage.length,
    egyptCovered: coverage.filter((c) => c.Egypt === "verified-reference").length,
    uaeCovered: coverage.filter((c) => c["United Arab Emirates"] === "verified-reference").length,
  };
}
