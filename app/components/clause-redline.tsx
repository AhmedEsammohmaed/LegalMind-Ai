"use client";

import { useMemo, useState } from "react";
import { compareClauseText, type ClauseSuggestion, type RedlinePart } from "@/lib/clause-redline";

type NegotiationPlan = {
  talkingPoints: string[];
  openingMessage: string;
  fallbackPosition: string;
  walkAwayQuestions: string[];
  unresolvedQuestions: string[];
  disclaimer: string;
};

function MarkedText({ parts, side }: { parts: RedlinePart[]; side: "original" | "proposed" }) {
  return <>{parts.map((part, index) => part.changed
    ? side === "original" ? <del key={index}>{part.text}</del> : <ins key={index}>{part.text}</ins>
    : <span key={index}>{part.text}</span>)}</>;
}

export function ClauseRedline({ original, findingId, jurisdiction, language }: {
  original: string; findingId: string; jurisdiction: string; language: "ar" | "en";
}) {
  const ar = language === "ar";
  const [sourceText, setSourceText] = useState(original);
  const [goal, setGoal] = useState("");
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<ClauseSuggestion | null>(null);
  const [proposal, setProposal] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [negotiationGoal, setNegotiationGoal] = useState("");
  const [negotiationConsent, setNegotiationConsent] = useState(false);
  const [negotiationPlan, setNegotiationPlan] = useState<NegotiationPlan | null>(null);
  const [negotiationLoading, setNegotiationLoading] = useState(false);
  const [negotiationError, setNegotiationError] = useState("");
  const [openingMessage, setOpeningMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const comparison = useMemo(() => draft ? compareClauseText(draft.originalClause, proposal) : null, [draft, proposal]);

  async function generate() {
    if (!consent || !goal.trim() || !sourceText.trim() || loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/suggest-clause", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ originalClause: sourceText.trim(), findingId, jurisdiction, language, goal, consent }),
      });
      const result = await response.json();
      if (!response.ok || typeof result.proposedClause !== "string" || !result.proposedClause.trim()) {
        throw new Error(typeof result.error === "string" ? result.error : ar ? "تعذر إنشاء المسودة." : "The draft could not be generated.");
      }
      setDraft({
        originalClause: sourceText.trim(), proposedClause: result.proposedClause,
        rationale: typeof result.rationale === "string" ? result.rationale : "",
        tradeoffs: typeof result.tradeoffs === "string" ? result.tradeoffs : "",
        unresolvedQuestions: Array.isArray(result.unresolvedQuestions) ? result.unresolvedQuestions.filter((q: unknown): q is string => typeof q === "string") : [],
        disclaimer: typeof result.disclaimer === "string" ? result.disclaimer : "",
        references: Array.isArray(result.references) ? result.references : [],
      });
      setProposal(result.proposedClause);
      setReviewed(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? "تعذر إنشاء المسودة." : "The draft could not be generated.");
    } finally {
      setLoading(false);
    }
  }

  async function createNegotiationPlan() {
    if (!draft || !negotiationConsent || !negotiationGoal.trim() || negotiationLoading) return;
    setNegotiationLoading(true);
    setNegotiationError("");
    try {
      const response = await fetch("/api/suggest-clause", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ originalClause: draft.originalClause, findingId, jurisdiction, language,
          goal: negotiationGoal, consent: negotiationConsent, mode: "negotiation" }),
      });
      const result = await response.json();
      if (!response.ok || typeof result.openingMessage !== "string") {
        throw new Error(typeof result.error === "string" ? result.error : ar ? "تعذر إعداد خطة التفاوض." : "The negotiation plan could not be prepared.");
      }
      const next: NegotiationPlan = {
        talkingPoints: Array.isArray(result.talkingPoints) ? result.talkingPoints : [],
        openingMessage: result.openingMessage,
        fallbackPosition: typeof result.fallbackPosition === "string" ? result.fallbackPosition : "",
        walkAwayQuestions: Array.isArray(result.walkAwayQuestions) ? result.walkAwayQuestions : [],
        unresolvedQuestions: Array.isArray(result.unresolvedQuestions) ? result.unresolvedQuestions : [],
        disclaimer: typeof result.disclaimer === "string" ? result.disclaimer : draft.disclaimer,
      };
      setNegotiationPlan(next);
      setOpeningMessage(next.openingMessage);
    } catch (caught) {
      setNegotiationError(caught instanceof Error ? caught.message : ar ? "تعذر إعداد خطة التفاوض." : "The negotiation plan could not be prepared.");
    } finally {
      setNegotiationLoading(false);
    }
  }

  async function copyOpeningMessage() {
    try {
      await navigator.clipboard.writeText(openingMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setNegotiationError(ar ? "تعذر النسخ. حدد النص وانسخه يدوياً." : "Copy failed. Select and copy the message manually.");
    }
  }

  function exportNegotiationPlan() {
    if (!draft || !negotiationPlan) return;
    const lines = [
      ar ? "# خطة تفاوض للمناقشة" : "# Negotiation plan for discussion",
      "", ar ? "## هدفك" : "## Your goal", negotiationGoal,
      "", ar ? "## نقاط رئيسية" : "## Key talking points", ...negotiationPlan.talkingPoints.map((point) => `- ${point}`),
      "", ar ? "## رسالة افتتاحية قابلة للتعديل" : "## Editable opening message", openingMessage,
      ...(negotiationPlan.fallbackPosition ? ["", ar ? "## موقف بديل" : "## Fallback position", negotiationPlan.fallbackPosition] : []),
      ...(negotiationPlan.walkAwayQuestions.length ? ["", ar ? "## أسئلة لتحديد حدودك" : "## Questions to define your limits", ...negotiationPlan.walkAwayQuestions.map((q) => `- ${q}`)] : []),
      ...(negotiationPlan.unresolvedQuestions.length ? ["", ar ? "## أسئلة غير محسومة" : "## Unresolved questions", ...negotiationPlan.unresolvedQuestions.map((q) => `- ${q}`)] : []),
      "", ar ? "## صياغة البند المختارة" : "## Selected clause proposal", proposal,
      "", negotiationPlan.disclaimer,
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `legalmind-negotiation-${findingId}.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportDraft() {
    if (!draft || !reviewed || !proposal.trim()) return;
    const lines = [
      ar ? "# مسودة تعديل البند للمناقشة" : "# Clause revision for discussion",
      "", ar ? "## النص المستخدم للمقارنة" : "## Comparison source", draft.originalClause,
      "", ar ? "## الصياغة المختارة" : "## Selected proposal", proposal.trim(),
      "", ar ? "## تفسير المسودة الأولية" : "## Initial draft rationale", draft.rationale,
      "", ar ? "## المقايضات" : "## Tradeoffs", draft.tradeoffs,
      "", ar ? "## أسئلة مفتوحة" : "## Open questions", ...draft.unresolvedQuestions.map((q) => `- ${q}`),
      ...(draft.references?.length ? ["", ar ? "## مراجع بحثية للسياق" : "## Research context", ...draft.references.map((r) => `- [${r.citation}](${r.url}) (${r.kind}, ${r.checkedOn})`)] : []),
      "", draft.disclaimer,
      ar ? "تم اختيار النص للمناقشة ويحتاج إلى مراجعة قانونية مختصة." : "Selected for discussion. Qualified legal review is still needed.",
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `legalmind-redline-${findingId}.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <details className="clause-redline" dir={ar ? "rtl" : "ltr"} lang={language}>
    <summary>{ar ? "اقتراح تعديل للبند" : "Compare a proposed revision"}</summary>
    <p>{ar ? "أنشئ مسودة للمناقشة ثم عدّلها وراجع الفروق قبل اختيارها." : "Generate a discussion draft, edit it and review the changes before selecting it."}</p>
    {!draft ? <>
      <label>{ar ? "النص المستخدم للمقارنة" : "Clause text to compare"}
        <textarea rows={5} maxLength={4000} value={sourceText} onChange={(e) => { setSourceText(e.target.value); setConsent(false); }}/>
      </label>
      <p className="fact-limit-note">{ar ? "تحقق من المقطع مع المستند الأصلي. يمكنك توسيع المقطع أو تعديله هنا." : "Check the excerpt against the original document. You can expand or edit this comparison copy."}</p>
      <label>{ar ? "هدف التعديل" : "Revision goal"}
        <textarea rows={3} maxLength={1000} value={goal} onChange={(e) => setGoal(e.target.value)}
          placeholder={ar ? "مثال: توضيح مهلة السداد" : "Example: clarify the payment period"}/>
      </label>
      <label className="source-check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}/>
        {ar ? "أوافق على إرسال هذا المقطع والهدف إلى OpenRouter لإنشاء المسودة." : "I agree to send this excerpt and goal to OpenRouter to generate the draft."}
      </label>
      <button className="secondary-button" type="button" disabled={!consent || !goal.trim() || loading || !sourceText.trim() || sourceText.length > 4000} onClick={() => void generate()}>
        {loading ? ar ? "جارٍ إعداد المسودة…" : "Generating draft…" : ar ? "إنشاء مسودة" : "Generate draft"}
      </button>
    </> : <>
      <p className="fact-limit-note">{ar ? "النص المشطوب حُذف من المقترح والنص المسطر أُضيف إليه." : "Struck text was removed from the proposal. Underlined text was added."}</p>
      <div className="redline-comparison">
        <div><strong>{ar ? "النص الأصلي" : "Original wording"}</strong><p>{comparison?.original.map((part, index) => <MarkedText key={index} parts={[part]} side="original"/>)}</p></div>
        <div><strong>{ar ? "الصياغة المقترحة" : "Proposed wording"}</strong><p>{comparison?.proposed.map((part, index) => <MarkedText key={index} parts={[part]} side="proposed"/>)}</p></div>
      </div>
      <label>{ar ? "عدّل المسودة" : "Edit the proposal"}
        <textarea rows={6} maxLength={6000} value={proposal} onChange={(e) => { setProposal(e.target.value); setReviewed(false); }}/>
      </label>
      {draft.rationale && <p><strong>{ar ? "سبب المسودة الأولية" : "Initial draft rationale"}</strong><br/>{draft.rationale}</p>}
      {draft.tradeoffs && <p><strong>{ar ? "المقايضات" : "Tradeoffs"}</strong><br/>{draft.tradeoffs}</p>}
      {!!draft.unresolvedQuestions.length && <div><strong>{ar ? "أسئلة مفتوحة" : "Open questions"}</strong><ul>{draft.unresolvedQuestions.map((q, i) => <li key={i}>{q}</li>)}</ul></div>}
      {!!draft.references?.length && <details><summary>{ar ? "مراجع البحث المستخدمة كسياق" : "Research context supplied to the draft"}</summary>
        <ul>{draft.references.map((r) => <li key={r.id}><a href={r.url} target="_blank" rel="noreferrer">{r.citation}</a> · {r.kind} · {r.checkedOn}</li>)}</ul>
      </details>}
      <p className="fact-limit-note">{draft.disclaimer}</p>
      <label className="source-check"><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)}/>
        {ar ? "راجعت الصياغة المختارة للمناقشة" : "I reviewed this wording for discussion"}
      </label>
      <div className="redline-actions">
        <button className="secondary-button" type="button" disabled={!reviewed || !proposal.trim()} onClick={exportDraft}>{ar ? "تنزيل المقارنة" : "Download comparison"}</button>
        <button className="secondary-button" type="button" onClick={() => { setDraft(null); setProposal(""); setReviewed(false); setConsent(false); setError(""); }}>{ar ? "تجاهل المسودة" : "Discard draft"}</button>
      </div>
      <details className="negotiation-assistant">
        <summary>{ar ? "إعداد خطة تفاوض ورسالة افتتاحية" : "Prepare negotiation points and an opening message"}</summary>
        <p>{ar ? "استخدم هدفك وموقفك المفضل لإعداد نقاط للنقاش ورسالة يمكنك تعديلها." : "Use your goal and preferred position to prepare talking points and an editable message."}</p>
        <label>{ar ? "هدف التفاوض" : "Negotiation goal"}<textarea rows={3} maxLength={1000} value={negotiationGoal} onChange={(e) => { setNegotiationGoal(e.target.value); setNegotiationPlan(null); setNegotiationConsent(false); }} /></label>
        <label className="source-check"><input type="checkbox" checked={negotiationConsent} onChange={(e) => setNegotiationConsent(e.target.checked)} />
          {ar ? "أوافق على إرسال مقطع البند وهدفي إلى OpenRouter لإعداد خطة التفاوض." : "I agree to send this clause excerpt and my goal to OpenRouter to prepare a negotiation plan."}
        </label>
        <button className="secondary-button" type="button" disabled={!negotiationConsent || !negotiationGoal.trim() || negotiationLoading} onClick={() => void createNegotiationPlan()}>
          {negotiationLoading ? ar ? "جارٍ إعداد الخطة…" : "Preparing plan…" : ar ? "إنشاء خطة تفاوض" : "Prepare negotiation plan"}
        </button>
        {negotiationPlan && <>
          {!!negotiationPlan.talkingPoints.length && <div><strong>{ar ? "نقاط للنقاش" : "Talking points"}</strong><ul>{negotiationPlan.talkingPoints.map((point, index) => <li key={index}>{point}</li>)}</ul></div>}
          <label>{ar ? "رسالة افتتاحية قابلة للتعديل" : "Editable opening message"}<textarea rows={6} maxLength={2400} value={openingMessage} onChange={(e) => setOpeningMessage(e.target.value)} /></label>
          {negotiationPlan.fallbackPosition && <p><strong>{ar ? "موقف بديل" : "Fallback position"}</strong><br />{negotiationPlan.fallbackPosition}</p>}
          {!!negotiationPlan.walkAwayQuestions.length && <div><strong>{ar ? "أسئلة لتحديد حدودك" : "Questions to define your limits"}</strong><ul>{negotiationPlan.walkAwayQuestions.map((q, i) => <li key={i}>{q}</li>)}</ul></div>}
          {!!negotiationPlan.unresolvedQuestions.length && <div><strong>{ar ? "أسئلة غير محسومة" : "Unresolved questions"}</strong><ul>{negotiationPlan.unresolvedQuestions.map((q, i) => <li key={i}>{q}</li>)}</ul></div>}
          <div className="redline-actions">
            <button className="secondary-button" type="button" disabled={!openingMessage.trim()} onClick={() => void copyOpeningMessage()}>{copied ? ar ? "تم النسخ" : "Copied" : ar ? "نسخ الرسالة" : "Copy message"}</button>
            <button className="secondary-button" type="button" onClick={exportNegotiationPlan}>{ar ? "تنزيل خطة التفاوض" : "Download negotiation plan"}</button>
          </div>
          <p className="fact-limit-note">{negotiationPlan.disclaimer}</p>
        </>}
        {negotiationError && <p role="alert" className="chat-error">{negotiationError}</p>}
      </details>
    </>}
    {error && <p role="alert" className="chat-error">{error}</p>}
  </details>;
}
