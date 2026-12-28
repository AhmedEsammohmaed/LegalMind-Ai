"use client";

import { useMemo, useState } from "react";
import { buildDeadlineRegister, generateIcsCalendar, type DeadlineSource } from "@/lib/deadline-export";

export function ObligationRegister({ obligations, language }: { obligations: DeadlineSource[]; language: "ar" | "en" }) {
  const ar = language === "ar";
  const entries = useMemo(() => buildDeadlineRegister(obligations), [obligations]);
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({});
  const verifiedEntries = entries.filter((entry) => entry.status === "exact-date" && entry.isoDate && confirmed[entry.id]);

  function downloadCalendar() {
    if (!verifiedEntries.length) return;
    const calendar = generateIcsCalendar(verifiedEntries, ar ? "مواعيد العقد التي راجعها المستخدم" : "User-verified contract dates");
    const url = URL.createObjectURL(new Blob([calendar], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "legalmind-verified-dates.ics"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section className="obligation-register" dir={ar ? "rtl" : "ltr"} lang={language}>
    <div className="obligation-register-heading"><div><div className="step-label"><span>04</span> {ar ? "سجل الالتزامات والمواعيد" : "OBLIGATION AND DEADLINE REGISTER"}</div><h2>{ar ? "تحقق من المسؤول والتوقيت" : "Review responsibility and timing"}</h2></div>
      <button className="secondary-button" type="button" disabled={!verifiedEntries.length} onClick={downloadCalendar}>{ar ? "تنزيل المواعيد المؤكدة" : "Download verified dates"}</button>
    </div>
    <p className="fact-limit-note">{ar ? "هذه عناصر مرشحة من صياغة النص. لا تُحوّل المهل النسبية إلى تواريخ، ولا تصدّر تاريخاً إلا بعد تأكيدك." : "These are candidates from the document wording. Relative periods are not converted into dates, and a date is exported only after you verify it."}</p>
    {!entries.length ? <p className="analysis-empty">{ar ? "لم تُكتشف صياغات التزام محددة." : "No matching obligation wording was detected."}</p> : <ul className="obligation-register-list">{entries.map((entry) => <li key={entry.id}>
      <div className="obligation-register-title"><strong>{entry.partyRole}: {entry.dutyVerb}</strong><span>{entry.pageNumber !== null ? ar ? `صفحة ${entry.pageNumber}` : `Page ${entry.pageNumber}` : ar ? "الصفحة غير محددة" : "Page unavailable"}</span></div>
      <blockquote>{entry.summary}</blockquote>
      {entry.amountCandidates.length > 0 && <p><strong>{ar ? "مبالغ مرشحة" : "Candidate amounts"}:</strong> {entry.amountCandidates.join(" · ")}</p>}
      {entry.status === "exact-date" && entry.isoDate ? <>
        <p><strong>{ar ? "تاريخ مرشح" : "Candidate date"}:</strong> {entry.isoDate}</p>
        <label className="source-check"><input type="checkbox" checked={Boolean(confirmed[entry.id])} onChange={(event) => setConfirmed((current) => ({ ...current, [entry.id]: event.target.checked }))}/>{ar ? "تحققت من هذا التاريخ في المستند الأصلي" : "I verified this date against the original"}</label>
      </> : <p className="obligation-timing-uncertain"><strong>{ar ? "التوقيت" : "Timing"}:</strong> {entry.rawTiming ?? (ar ? "لا يوجد تاريخ صريح" : "No explicit date found")} · {ar ? "تأكيد الشرط أو نقطة البدء مطلوب" : "Confirm the trigger or due date"}</p>}
      {entry.triggers.length > 0 && <p><strong>{ar ? "عبارة بدء محتملة" : "Possible trigger"}:</strong> {entry.triggers.join(" · ")}</p>}
      {entry.conditions.length > 0 && <p><strong>{ar ? "شرط محتمل" : "Possible condition"}:</strong> {entry.conditions.join(" · ")}</p>}
    </li>)}</ul>}
    {verifiedEntries.length > 0 && <p className="source-reviewed" role="status">{ar ? `سيتم تصدير ${verifiedEntries.length} تاريخاً راجعته.` : `${verifiedEntries.length} user-verified date(s) will be exported.`}</p>}
  </section>;
}
