export type DisplayLegalSource = {
  label: string;
  citation: string;
  url: string;
  kind: "curated-summary" | "official-excerpt";
  text: string;
  checkedOn: string;
  caveat: string;
  sourceVersion?: string;
  effectiveFrom?: string;
  sourceMetadata?: {
    issuingAuthority: string;
    status: string;
    checkedOn: string;
    versionDescription: string;
    territorialScope: string;
    reviewStatus: "pending-counsel-review" | "counsel-reviewed";
  };
};

export function LegalSources({ sources, arabic }: { sources: DisplayLegalSource[]; arabic: boolean }) {
  if (!sources.length) return null;
  return <section className="legal-references chat-retrieved-sources" aria-label={arabic ? "المصادر القانونية" : "Legal sources"}>
    <strong>{arabic ? "مصادر للمراجعة" : "Resources to check"}</strong>
    <p className="source-verification-limit">{arabic ? "الروابط تقود إلى مراجع مسترجعة. وجود الرابط لا يعني أن كل ادعاء في الإجابة قد تم التحقق منه قانونياً." : "These are retrieved references. A linked source does not mean every claim in the answer has been independently verified."}</p>
    <ul>{sources.map((source) => <li key={source.label}>
      <a href={source.url} target="_blank" rel="noreferrer"><b>[{source.label}]</b> {source.citation} <span aria-hidden="true">↗</span></a>
      <p>{source.kind === "curated-summary"
        ? arabic ? "ملخص منتقى" : "Curated summary"
        : arabic ? "مقتطف رسمي" : "Official excerpt"} · {arabic ? "تم الفحص" : "Checked"} {source.checkedOn}</p>
      {source.sourceVersion && <p>{arabic ? "نسخة المصدر" : "Source version"}: {source.sourceVersion}</p>}
      {source.effectiveFrom && <p>{arabic ? "تاريخ السريان المذكور" : "Recorded effective date"}: {source.effectiveFrom}</p>}
      {source.sourceMetadata && <p className="source-review-status">{arabic ? "حالة المراجعة" : "Review status"}: {source.sourceMetadata.reviewStatus === "counsel-reviewed" ? arabic ? "مراجَع من محامٍ" : "Counsel reviewed" : arabic ? "بانتظار مراجعة محامٍ" : "Pending counsel review"}</p>}
      <details><summary>{arabic ? "النص والسياق والمراجعة" : "Passage, source status and review"}</summary><blockquote>{source.text}</blockquote><p>{source.caveat}</p>{source.sourceMetadata && <><p>{arabic ? "الجهة" : "Issuing authority"}: {source.sourceMetadata.issuingAuthority}</p><p>{arabic ? "حالة المصدر" : "Source status"}: {source.sourceMetadata.status} · {arabic ? "تم التحقق" : "checked"} {source.sourceMetadata.checkedOn}</p><p>{source.sourceMetadata.versionDescription}</p><p>{source.sourceMetadata.territorialScope}</p></>}</details>
    </li>)}</ul>
  </section>;
}
