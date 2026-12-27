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
  return <details className="legal-references">
    <summary>{arabic ? "المراجع القانونية المسترجعة" : "Retrieved legal references"}</summary>
    <ul>{sources.map((source) => <li key={source.label}>
      <strong>[{source.label}] <a href={source.url} target="_blank" rel="noreferrer">{source.citation}</a></strong>
      <p>{source.kind === "curated-summary"
        ? arabic ? "ملخص منتقى" : "Curated summary"
        : arabic ? "مقتطف رسمي" : "Official excerpt"} · {source.checkedOn}</p>
      {source.sourceVersion && <p>{arabic ? "نسخة المصدر" : "Source version"}: {source.sourceVersion}</p>}
      {source.effectiveFrom && <p>{arabic ? "تاريخ السريان المذكور" : "Recorded effective date"}: {source.effectiveFrom}</p>}
      <p>{source.text}</p><p>{source.caveat}</p>
    </li>)}</ul>
  </details>;
}
