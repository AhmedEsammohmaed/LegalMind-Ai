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
};

export function LegalSources({ sources, arabic }: { sources: DisplayLegalSource[]; arabic: boolean }) {
  if (!sources.length) return null;
  return <section className="legal-references chat-retrieved-sources" aria-label={arabic ? "المصادر القانونية" : "Legal sources"}>
    <strong>{arabic ? "مصادر للمراجعة" : "Resources to check"}</strong>
    <ul>{sources.map((source) => <li key={source.label}>
      <a href={source.url} target="_blank" rel="noreferrer"><b>[{source.label}]</b> {source.citation} <span aria-hidden="true">↗</span></a>
      <p>{source.kind === "curated-summary"
        ? arabic ? "ملخص منتقى" : "Curated summary"
        : arabic ? "مقتطف رسمي" : "Official excerpt"} · {arabic ? "تم الفحص" : "Checked"} {source.checkedOn}</p>
      {source.sourceVersion && <p>{arabic ? "نسخة المصدر" : "Source version"}: {source.sourceVersion}</p>}
      {source.effectiveFrom && <p>{arabic ? "تاريخ السريان المذكور" : "Recorded effective date"}: {source.effectiveFrom}</p>}
      <details><summary>{arabic ? "النص والسياق" : "Passage and caveat"}</summary><blockquote>{source.text}</blockquote><p>{source.caveat}</p></details>
    </li>)}</ul>
  </section>;
}
