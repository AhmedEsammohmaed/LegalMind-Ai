export type EvidenceTaxonomyLabel =
  | "ambiguity"
  | "commercial-imbalance"
  | "missing-protection"
  | "potential-legal-issue"
  | "factual-uncertainty";

export type EvidenceTaxonomyEntry = {
  label: EvidenceTaxonomyLabel;
  displayEn: string;
  displayAr: string;
  noteEn: string;
  noteAr: string;
};

const TAXONOMY_META: Record<EvidenceTaxonomyLabel, Omit<EvidenceTaxonomyEntry, "label">> = {
  ambiguity: {
    displayEn: "Ambiguity",
    displayAr: "غموض في الصياغة",
    noteEn: "Wording may be open to more than one interpretation; clarify triggers, scope, or deadlines.",
    noteAr: "قد يحتمل النص أكثر من تفسير؛ يُنصح بتوضيح الشروط أو النطاق أو المهل.",
  },
  "commercial-imbalance": {
    displayEn: "Commercial term to balance",
    displayAr: "شرط تجاري يحتاج مراجعة التوازن",
    noteEn: "Allocates payment, risk, exclusivity, or control between parties; review commercial fairness.",
    noteAr: "يوزع السداد أو المخاطر أو الحصرية أو الصلاحيات بين الأطراف؛ راجع مدى التوازن التجاري.",
  },
  "missing-protection": {
    displayEn: "Protection check",
    displayAr: "التحقق من وجود حماية كافية",
    noteEn: "Topic is present; confirm whether matching exceptions, limits, or procedures are clearly written.",
    noteAr: "الموضوع مذكور؛ تأكد من وضوح الاستثناءات أو الحدود أو الإجراءات المقابلة.",
  },
  "potential-legal-issue": {
    displayEn: "Requires legal review",
    displayAr: "يتطلب مراجعة قانونية مختصة",
    noteEn: "Touches regulated topics (liability, IP, data, governing law); verify under the applicable law.",
    noteAr: "يمس موضوعات منظمة قانوناً (المسؤولية، الملكية الفكرية، البيانات، القانون الواجب التطبيق)؛ تحقق وفق القانون الساري.",
  },
  "factual-uncertainty": {
    displayEn: "Factual confirmation needed",
    displayAr: "يتطلب تأكيداً للوقائع",
    noteEn: "Depends on external dates, dependencies, addresses, or party details not verified here.",
    noteAr: "يعتمد على تواريخ أو اعتماديات أو عناوين أو بيانات أطراف لم يتم التحقق منها هنا.",
  },
};

const FINDING_TAXONOMY_MAP: Record<string, EvidenceTaxonomyLabel> = {
  "payment-contingent": "commercial-imbalance",
  "payment-timing": "ambiguity",
  scope: "ambiguity",
  deadlines: "factual-uncertainty",
  termination: "missing-protection",
  ownership: "potential-legal-issue",
  liability: "potential-legal-issue",
  confidentiality: "missing-protection",
  "data-protection": "potential-legal-issue",
  renewal: "commercial-imbalance",
  exclusivity: "commercial-imbalance",
  expenses: "ambiguity",
  warranties: "commercial-imbalance",
  "force-majeure": "missing-protection",
  subcontracting: "missing-protection",
  notices: "factual-uncertainty",
  amendments: "ambiguity",
  "late-payment": "commercial-imbalance",
  disputes: "potential-legal-issue",
};

export function getEvidenceTaxonomy(findingId: string): EvidenceTaxonomyEntry {
  const label = FINDING_TAXONOMY_MAP[findingId] ?? "ambiguity";
  return {
    label,
    ...TAXONOMY_META[label],
  };
}
