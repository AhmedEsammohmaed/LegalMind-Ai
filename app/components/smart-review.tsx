"use client";

import { useState } from "react";
import { getContractReviewInsight, type ContractReviewInsight } from "@/lib/contract-review-insights";
import { ClauseRedline } from "@/app/components/clause-redline";

type ReviewFinding = {
  id: string;
  title: string;
  evidence: string;
  pageNumber: number | null;
  question: string;
  review?: ContractReviewInsight;
  relatedEvidence?: Array<{ evidence: string; startOffset: number; endOffset: number; pageNumber: number | null }>;
};

export function SmartReview({ findings, language, jurisdiction }: { findings: ReviewFinding[]; language: "ar" | "en"; jurisdiction: string }) {
  const [reviewed, setReviewed] = useState<string[]>([]);
  const [onlyPending, setOnlyPending] = useState(false);
  const ar = language === "ar";
  const visible = findings.filter((finding) => !onlyPending || !reviewed.includes(finding.id));
  if (!findings.length) return null;

  return <section className="smart-review" dir={ar ? "rtl" : "ltr"} lang={language}>
    <div className="smart-review-heading">
      <div>
        <div className="step-label">{ar ? "مراجعة البنود" : "CLAUSE REVIEW"}</div>
        <h2>{ar ? "نقاط للمناقشة" : "Review discussion points"}</h2>
      </div>
      <span className="analysis-count">{reviewed.length}/{findings.length} {ar ? "تمت مراجعتها" : "reviewed"}</span>
    </div>
    <p>{ar ? "افتح كل نقطة لمراجعة النص والأثر المحتمل والخطوة المقترحة. تستند الإرشادات إلى الموضوع وقد لا تنطبق على كل حالة."
      : "Open each item to see its wording, possible impact and suggested next step. Guidance depends on the surrounding terms."}</p>
    <label className="source-check"><input type="checkbox" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)}/>
      {ar ? "عرض ما لم تتم مراجعته فقط" : "Show only items not yet reviewed"}</label>
    <div className="smart-review-list">{visible.map((finding) => {
      const review = finding.review ?? getContractReviewInsight(finding.id, language, finding.evidence);
      const done = reviewed.includes(finding.id);
      return <details className="smart-review-item" key={finding.id}>
        <summary><strong>{finding.title}</strong><span>{review.focusLabel}{finding.pageNumber !== null ? ` · ${ar ? "صفحة" : "page"} ${finding.pageNumber}` : ""}{done ? ` · ${ar ? "تمت المراجعة" : "reviewed"}` : ""}</span></summary>
        <blockquote>{finding.evidence}</blockquote>
        {!!finding.relatedEvidence?.length && <details className="smart-review-related">
          <summary>{ar ? "مقاطع أخرى مرتبطة" : "Other matching passages"} ({finding.relatedEvidence.length})</summary>
          {finding.relatedEvidence.map((item) => <div key={item.startOffset}>
            <blockquote>{item.evidence}</blockquote>
            <small>{item.pageNumber !== null ? `${ar ? "صفحة" : "Page"} ${item.pageNumber} · ` : ""}{item.startOffset}–{item.endOffset}</small>
          </div>)}
        </details>}
        {review.signalText && <p><strong>{ar ? "عبارة مرصودة" : "Matched phrase"}:</strong> <q>{review.signalText}</q></p>}
        <p><strong>{ar ? "الأثر المحتمل" : "Possible impact"}</strong><br/>{review.impact}</p>
        <p><strong>{ar ? "خطوة مقترحة" : "Suggested next step"}</strong><br/>{review.nextStep}</p>
        <p><strong>{ar ? "سؤال للمناقشة" : "Question to discuss"}</strong><br/>{finding.question}</p>
        <ClauseRedline original={finding.evidence} findingId={finding.id} language={language} jurisdiction={jurisdiction}/>
        <label className="source-check"><input type="checkbox" checked={done} onChange={(e) => setReviewed((current) => e.target.checked
          ? [...current, finding.id] : current.filter((id) => id !== finding.id))}/>
          {ar ? "راجعت هذه النقطة" : "I reviewed this item"}</label>
      </details>;
    })}</div>
    {!visible.length && <p role="status">{ar ? "تمت مراجعة جميع النقاط في هذه الجلسة." : "All items are marked reviewed in this session."}</p>}
    <p className="fact-limit-note">{ar ? "علامات المراجعة مؤقتة ولا تؤكد صلاحية البند قانونياً." : "Review marks are temporary and do not confirm legal validity."}</p>
  </section>;
}
