import { createHash } from "node:crypto";
import type { Jurisdiction } from "@/lib/legal-sources";

export type ProvisionSnapshot = {
  id: string;
  topicId: string;
  sourceId: string;
  citation: string;
  jurisdiction: Exclude<Jurisdiction, "I’m not sure">;
  territorialCaveat: string;
  territorialCaveatAr: string;
  effectiveFrom: string;
  checkedOn: string;
  officialUrl: string;
  snapshotType: "curated-summary" | "official-excerpt";
  language: "ar" | "en";
  text: string;
  sha256: string;
};

export function computeSnapshotHash(text: string): string {
  return createHash("sha256").update(text.trim(), "utf8").digest("hex");
}

function makeSnapshot(input: Omit<ProvisionSnapshot, "sha256">): ProvisionSnapshot {
  return {
    ...input,
    sha256: computeSnapshotHash(input.text),
  };
}

/**
 * Versioned, SHA-256-hashed legal provision snapshots for Egypt and the UAE.
 *
 * All entries here are explicitly marked `snapshotType: "curated-summary"` so
 * downstream code never presents them as verbatim Official Gazette text.
 */
export const PROVISION_SNAPSHOTS: ProvisionSnapshot[] = [
  makeSnapshot({
    id: "eg-civil-147",
    topicId: "amendments",
    sourceId: "EG-CIVIL-CODE-131-1948",
    citation: "Egyptian Civil Code No. 131 of 1948, Art. 147",
    jurisdiction: "Egypt",
    territorialCaveat: "Egypt national civil law; verify Official Gazette for current amendments.",
    territorialCaveatAr: "تشريع مدني وطني في مصر؛ تحقق من الجريدة الرسمية لأحدث التعديلات.",
    effectiveFrom: "1949-10-15",
    checkedOn: "2026-11-18",
    officialUrl: "https://www.eta.gov.eg/sites/default/files/2024-10/law-131-1948.pdf",
    snapshotType: "curated-summary",
    language: "en",
    text: "A contract makes the law of the parties. It can be revoked or altered only by mutual consent of the parties or for reasons provided by law. Exceptional general unpredictable events that make performance excessively onerous may allow judicial rebalancing.",
  }),
  makeSnapshot({
    id: "eg-civil-646",
    topicId: "scope",
    sourceId: "EG-CIVIL-CODE-131-1948",
    citation: "Egyptian Civil Code No. 131 of 1948, Art. 646 (Work/Service Contracts)",
    jurisdiction: "Egypt",
    territorialCaveat: "Egypt national civil law; freelance/service agreements are often analyzed under contracting provisions.",
    territorialCaveatAr: "تشريع مدني وطني في مصر؛ غالباً ما تُناقش عقود العمل الحر والخدمات ضمن أحكام المقاولة.",
    effectiveFrom: "1949-10-15",
    checkedOn: "2026-11-18",
    officialUrl: "https://www.eta.gov.eg/sites/default/files/2024-10/law-131-1948.pdf",
    snapshotType: "curated-summary",
    language: "en",
    text: "In a contract for work/services, one party undertakes to perform work or deliver a service for remuneration without being subordinate to the other party. Clear scope, deliverables, and acceptance terms reduce disputes.",
  }),
  makeSnapshot({
    id: "eg-civil-224",
    topicId: "liability",
    sourceId: "EG-CIVIL-CODE-131-1948",
    citation: "Egyptian Civil Code No. 131 of 1948, Art. 217–224 (Liability & Agreed Damages)",
    jurisdiction: "Egypt",
    territorialCaveat: "Egypt national civil law; fraud or gross negligence cannot generally be excluded in advance.",
    territorialCaveatAr: "تشريع مدني وطني في مصر؛ لا يجوز عموماً الإعفاء المسبق من الغش أو الخطأ الجسيم.",
    effectiveFrom: "1949-10-15",
    checkedOn: "2026-11-18",
    officialUrl: "https://www.eta.gov.eg/sites/default/files/2024-10/law-131-1948.pdf",
    snapshotType: "curated-summary",
    language: "en",
    text: "Parties may generally agree on limits of liability or liquidated damages, except for fraud or gross negligence. Courts may reduce agreed damages if the debtor proves the amount is grossly exaggerated or the obligation was partially performed.",
  }),
  makeSnapshot({
    id: "eg-data-151",
    topicId: "data-protection",
    sourceId: "EG-PERSONAL-DATA-151-2020",
    citation: "Egypt Personal Data Protection Law No. 151 of 2020",
    jurisdiction: "Egypt",
    territorialCaveat: "Egypt national law; check executive regulations and licensing requirements for specific processing.",
    territorialCaveatAr: "قانون وطني مصري؛ تحقق من اللائحة التنفيذية ومتطلبات الترخيص للمعالجة المحددة.",
    effectiveFrom: "2020-10-16",
    checkedOn: "2026-11-16",
    officialUrl: "https://escc.gov.eg/assets/docs/law-151-2020.pdf",
    snapshotType: "curated-summary",
    language: "en",
    text: "Regulates processing, storage, and cross-border transfer of personal data. Contracts involving personal data should define permitted purposes, security safeguards, breach notification duties, and post-termination deletion.",
  }),
  makeSnapshot({
    id: "ae-civil-25-2025-general",
    topicId: "scope",
    sourceId: "AE-CIVIL-TRANSACTIONS-25-2025",
    citation: "UAE Federal Decree by Law No. 25 of 2025 (Civil Transactions Law)",
    jurisdiction: "United Arab Emirates",
    territorialCaveat: "UAE federal framework. Free zones such as DIFC and ADGM have separate civil/contract legal regimes.",
    territorialCaveatAr: "الإطار الاتحادي في الإمارات. للمناطق الحرة مثل DIFC وADGM أنظمة قانونية مستقلة للعقود.",
    effectiveFrom: "2026-06-01",
    checkedOn: "2026-11-18",
    officialUrl: "https://uaelegislation.gov.ae/en/legislations/4011/download",
    snapshotType: "curated-summary",
    language: "en",
    text: "Establishes the UAE federal civil transactions framework effective 1 June 2026 (replacing Federal Law No. 5 of 1985). Verify whether the contract falls under federal law, an emirate-specific rule, or a financial free zone (DIFC/ADGM).",
  }),
  makeSnapshot({
    id: "ae-civil-25-2025-termination",
    topicId: "termination",
    sourceId: "AE-CIVIL-TRANSACTIONS-25-2025",
    citation: "UAE Federal Decree by Law No. 25 of 2025 (Contract Termination & Performance)",
    jurisdiction: "United Arab Emirates",
    territorialCaveat: "UAE federal framework; DIFC/ADGM contracts follow their own contract codes.",
    territorialCaveatAr: "الإطار الاتحادي في الإمارات؛ تخضع عقود DIFC وADGM لقوانين العقود الخاصة بهما.",
    effectiveFrom: "2026-06-01",
    checkedOn: "2026-11-18",
    officialUrl: "https://uaelegislation.gov.ae/en/legislations/4011/download",
    snapshotType: "curated-summary",
    language: "en",
    text: "Contracts should clearly state notice periods, cure rights, payment for completed or in-progress deliverables, and post-termination duties. Verify current Arabic official text before relying on English translations.",
  }),
  makeSnapshot({
    id: "ae-data-45-2021",
    topicId: "data-protection",
    sourceId: "AE-PERSONAL-DATA-45-2021",
    citation: "UAE Federal Decree-Law No. 45 of 2021 (Personal Data Protection)",
    jurisdiction: "United Arab Emirates",
    territorialCaveat: "UAE federal law; DIFC and ADGM operate separate data protection laws.",
    territorialCaveatAr: "قانون اتحادي إماراتي؛ لدى DIFC وADGM قوانين مستقلة لحماية البيانات.",
    effectiveFrom: "2022-01-02",
    checkedOn: "2026-11-16",
    officialUrl: "https://uaelegislation.gov.ae/en/legislations/1972",
    snapshotType: "curated-summary",
    language: "en",
    text: "Governs personal data processing, security controls, data-subject rights, and cross-border transfers outside DIFC/ADGM. Service agreements should specify controller/processor roles and breach notice timelines.",
  }),
];

export function getProvisionSnapshots(jurisdiction: Jurisdiction, topicId?: string): ProvisionSnapshot[] {
  if (jurisdiction === "I’m not sure") return [];
  return PROVISION_SNAPSHOTS.filter(
    (snap) => snap.jurisdiction === jurisdiction && (!topicId || snap.topicId === topicId),
  );
}
