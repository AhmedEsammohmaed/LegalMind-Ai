import type { GeneratedContract } from "@/lib/contract-generator";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function openPrintWindow(html: string, title: string): boolean {
  const popup = window.open("", "_blank", "width=980,height=780");
  if (!popup) return false;
  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  popup.document.title = title;
  popup.focus();
  window.setTimeout(() => {
    try { popup.print(); } catch { /* User can print manually */ }
  }, 350);
  return true;
}

const SHARED_PRINT_CSS = `
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 28px 34px;
    font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
    color: #1f2b27;
    background: #fff;
    font-size: 12.5px;
    line-height: 1.65;
  }
  .toolbar {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-bottom: 18px;
    padding-bottom: 12px;
    border-bottom: 1px solid #e5ebe7;
  }
  .btn {
    border: 1px solid #184d40;
    background: #184d40;
    color: #fff;
    padding: 8px 14px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  .btn-ghost {
    background: #fff;
    color: #184d40;
  }
  header.doc-head {
    border-bottom: 2px solid #184d40;
    padding-bottom: 14px;
    margin-bottom: 20px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 16px;
  }
  .brand { font-size: 12px; letter-spacing: 1.2px; text-transform: uppercase; color: #184d40; font-weight: 700; }
  h1 { margin: 4px 0 4px; font-size: 24px; line-height: 1.25; color: #182622; }
  .subtitle { margin: 0; color: #5f6f69; font-size: 12.5px; }
  .meta-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 20px;
    padding: 12px 14px;
    background: #f5f8f6;
    border: 1px solid #e1eae4;
    border-radius: 8px;
  }
  .meta-grid span { display: block; font-size: 10px; color: #6c7d76; text-transform: uppercase; letter-spacing: 0.6px; }
  .meta-grid strong { display: block; font-size: 12px; color: #1f2b27; margin-top: 2px; }
  .warning-box {
    margin: 0 0 18px;
    padding: 12px 14px;
    background: #fffaf0;
    border: 1px solid #ead7a4;
    border-inline-start: 4px solid #c39a3b;
    border-radius: 6px;
    font-size: 11.5px;
  }
  .warning-box h3 { margin: 0 0 6px; font-size: 12px; color: #6d5318; }
  .warning-box ul { margin: 0; padding-inline-start: 18px; }
  section.clause {
    margin-bottom: 14px;
    page-break-inside: avoid;
  }
  section.clause h2 {
    margin: 0 0 4px;
    font-size: 13.5px;
    color: #184d40;
    border-bottom: 1px solid #edf1ee;
    padding-bottom: 3px;
  }
  section.clause p {
    margin: 4px 0 0;
    white-space: pre-wrap;
  }
  .signatures {
    margin-top: 28px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 28px;
    page-break-inside: avoid;
  }
  .sig-box {
    border-top: 1px solid #96a69e;
    padding-top: 8px;
    font-size: 12px;
  }
  .sig-line { margin-top: 34px; border-bottom: 1px dashed #96a69e; }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 10px 0 18px;
    font-size: 11.5px;
  }
  th, td {
    border: 1px solid #dfe6e1;
    padding: 7px 9px;
    text-align: start;
    vertical-align: top;
  }
  th { background: #f2f6f3; color: #24362e; font-weight: 600; }
  .finding {
    margin: 0 0 12px;
    padding: 10px 12px;
    border: 1px solid #e1e8e3;
    border-radius: 6px;
    page-break-inside: avoid;
  }
  .finding blockquote {
    margin: 6px 0;
    padding: 6px 10px;
    background: #f6f8f6;
    border-inline-start: 3px solid #7ea18c;
    font-size: 11.5px;
    white-space: pre-wrap;
  }
  footer.disclaimer {
    margin-top: 26px;
    padding-top: 10px;
    border-top: 1px solid #dfe6e1;
    font-size: 10.5px;
    color: #63736c;
  }
  @media print {
    .toolbar { display: none !important; }
    body { padding: 0; }
  }
`;

export function openContractPdfPrint(doc: GeneratedContract, partyOneLabel: string, partyTwoLabel: string): boolean {
  const isAr = doc.language === "ar";
  const html = `<!doctype html>
<html lang="${doc.language}" dir="${isAr ? "rtl" : "ltr"}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(doc.title)}</title>
  <style>${SHARED_PRINT_CSS}</style>
</head>
<body>
  <div class="toolbar">
    <button class="btn btn-ghost" onclick="window.close()">${isAr ? "إغلاق" : "Close"}</button>
    <button class="btn" onclick="window.print()">${isAr ? "طباعة / حفظ كـ PDF" : "Print / Save as PDF"}</button>
  </div>
  <header class="doc-head">
    <div>
      <div class="brand">LegalMind AI · ${isAr ? "مسودة عقد للمراجعة" : "Draft Contract"}</div>
      <h1>${escapeHtml(doc.title)}</h1>
      <p class="subtitle">${escapeHtml(doc.contractTypeLabel)}</p>
    </div>
    <div style="text-align:${isAr ? "left" : "right"};font-size:11px;color:#5f6f69;">
      <div>${isAr ? "التاريخ" : "Generated"}: ${escapeHtml(doc.generatedAt)}</div>
      <div>${isAr ? "إصدار المصادر" : "Catalog"}: ${escapeHtml(doc.catalogVersion)}</div>
    </div>
  </header>

  <div class="meta-grid">
    <div><span>${isAr ? "نوع العقد" : "Contract Type"}</span><strong>${escapeHtml(doc.contractTypeLabel)}</strong></div>
    <div><span>${isAr ? "الاختصاص" : "Jurisdiction"}</span><strong>${escapeHtml(doc.jurisdiction)}</strong></div>
    <div><span>${isAr ? "الحالة" : "Status"}</span><strong>${doc.missingItems.length ? (isAr ? `ناقصة (${doc.missingItems.length})` : `Draft — ${doc.missingItems.length} missing`) : (isAr ? "جاهز لمراجعة المحامي" : "Ready for counsel review")}</strong></div>
  </div>

  ${doc.missingItems.length ? `
    <div class="warning-box">
      <h3>${isAr ? "معلومات ناقصة يجب استكمالها قبل التوقيع" : "Missing Information to Complete Before Signature"}</h3>
      <ul>${doc.missingItems.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
    </div>
  ` : ""}

  ${doc.clauses.map((clause) => `
    <section class="clause">
      <h2>${escapeHtml(clause.number)}. ${escapeHtml(clause.heading)}</h2>
      <p>${escapeHtml(clause.body)}</p>
    </section>
  `).join("")}

  <div class="signatures">
    <div class="sig-box">
      <strong>${escapeHtml(partyOneLabel)}</strong>
      <div class="sig-line"></div>
      <div style="margin-top:5px;color:#6c7d76;font-size:11px;">${isAr ? "الاسم والتوقيع والتاريخ" : "Name, Signature & Date"}</div>
    </div>
    <div class="sig-box">
      <strong>${escapeHtml(partyTwoLabel)}</strong>
      <div class="sig-line"></div>
      <div style="margin-top:5px;color:#6c7d76;font-size:11px;">${isAr ? "الاسم والتوقيع والتاريخ" : "Name, Signature & Date"}</div>
    </div>
  </div>

  ${doc.citations.length ? `
    <section class="clause" style="margin-top:26px;">
      <h2>${isAr ? "مراجع قانونية للبحث والتحقق" : "Authoritative Legal Source References (Verify Current Law)"}</h2>
      <table>
        <thead>
          <tr>
            <th>${isAr ? "الموضوع" : "Topic"}</th>
            <th>${isAr ? "المصدر" : "Source"}</th>
            <th>${isAr ? "المادة" : "Citation"}</th>
            <th>${isAr ? "تاريخ التحقق" : "Checked On"}</th>
          </tr>
        </thead>
        <tbody>
          ${doc.citations.map((c) => `
            <tr>
              <td>${escapeHtml(c.topic)}</td>
              <td>${escapeHtml(c.title)}<br/><span style="color:#5f6f69;font-size:10.5px;">${escapeHtml(c.url)}</span></td>
              <td>${escapeHtml(c.citation)}</td>
              <td>${escapeHtml(c.checkedOn)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </section>
  ` : ""}

  <section class="clause">
    <h2>${isAr ? "قائمة المراجعة القانونية قبل التوقيع" : "Pre-Signature Legal Review Checklist"}</h2>
    <ul style="margin:6px 0 0;padding-inline-start:18px;">${doc.reviewChecklist.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
  </section>

  <footer class="disclaimer">${escapeHtml(doc.disclaimer)}</footer>
</body>
</html>`;
  return openPrintWindow(html, doc.title);
}

export type ReviewPdfPayload = {
  fileName: string;
  jurisdiction: string;
  language: "ar" | "en";
  summary: string;
  catalogVersion: string;
  missingClauses: string[];
  importantDates: Array<{ label: string; value: string; pageNumber: number | null }>;
  paymentFacts: Array<{ label: string; value: string; pageNumber: number | null }>;
  findings: Array<{
    title: string;
    category: string;
    evidence: string;
    explanation: string;
    question: string;
    review?: { impact: string; nextStep: string; focusLabel: string; signalText: string | null };
    pageNumber: number | null;
    references: Array<{ title: string; citation: string; url: string; checkedOn: string }>;
  }>;
  disclaimer: string;
};

export function openReviewReportPdfPrint(payload: ReviewPdfPayload): boolean {
  const isAr = payload.language === "ar";
  const title = isAr ? `تقرير مراجعة — ${payload.fileName}` : `Contract Review Report — ${payload.fileName}`;
  const html = `<!doctype html>
<html lang="${payload.language}" dir="${isAr ? "rtl" : "ltr"}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>${SHARED_PRINT_CSS}</style>
</head>
<body>
  <div class="toolbar">
    <button class="btn btn-ghost" onclick="window.close()">${isAr ? "إغلاق" : "Close"}</button>
    <button class="btn" onclick="window.print()">${isAr ? "طباعة / حفظ كـ PDF" : "Print / Save as PDF"}</button>
  </div>
  <header class="doc-head">
    <div>
      <div class="brand">LegalMind AI · ${isAr ? "تقرير الفحص الأولي للعقد" : "Contract Screening Report"}</div>
      <h1>${escapeHtml(payload.fileName)}</h1>
      <p class="subtitle">${escapeHtml(payload.summary)}</p>
    </div>
    <div style="text-align:${isAr ? "left" : "right"};font-size:11px;color:#5f6f69;">
      <div>${escapeHtml(new Date().toISOString().slice(0, 10))}</div>
      <div>${isAr ? "سجل المصادر" : "Catalog"}: ${escapeHtml(payload.catalogVersion)}</div>
    </div>
  </header>

  <div class="meta-grid">
    <div><span>${isAr ? "الاختصاص المختار" : "Jurisdiction"}</span><strong>${escapeHtml(payload.jurisdiction)}</strong></div>
    <div><span>${isAr ? "اللغة" : "Language"}</span><strong>${isAr ? "العربية" : "English"}</strong></div>
    <div><span>${isAr ? "البنود المرصودة" : "Items Flagged"}</span><strong>${payload.findings.length}</strong></div>
  </div>

  ${payload.missingClauses.length ? `
    <div class="warning-box">
      <h3>${isAr ? "بنود مهمة قد تكون ناقصة أو غير مرصودة" : "Key Clauses Potentially Missing or Undetected"}</h3>
      <ul>${payload.missingClauses.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
    </div>
  ` : ""}

  ${payload.paymentFacts.length ? `
    <section class="clause">
      <h2>${isAr ? "المبالغ والتزامات الدفع المرصودة" : "Candidate Payment Obligations & Amounts"}</h2>
      <table>
        <thead><tr><th>${isAr ? "الوصف" : "Label"}</th><th>${isAr ? "القيمة" : "Value"}</th><th>${isAr ? "الصفحة" : "Page"}</th></tr></thead>
        <tbody>${payload.paymentFacts.map((f) => `<tr><td>${escapeHtml(f.label)}</td><td>${escapeHtml(f.value)}</td><td>${f.pageNumber ?? "—"}</td></tr>`).join("")}</tbody>
      </table>
    </section>
  ` : ""}

  ${payload.importantDates.length ? `
    <section class="clause">
      <h2>${isAr ? "التواريخ المهمة المرصودة" : "Important Dates Found"}</h2>
      <table>
        <thead><tr><th>${isAr ? "الوصف" : "Label"}</th><th>${isAr ? "التاريخ" : "Date"}</th><th>${isAr ? "الصفحة" : "Page"}</th></tr></thead>
        <tbody>${payload.importantDates.map((d) => `<tr><td>${escapeHtml(d.label)}</td><td>${escapeHtml(d.value)}</td><td>${d.pageNumber ?? "—"}</td></tr>`).join("")}</tbody>
      </table>
    </section>
  ` : ""}

  <section class="clause">
    <h2>${isAr ? "البنود والملاحظات والأسئلة المقترحة" : "Flagged Clauses, Observations & Suggested Questions"}</h2>
    ${payload.findings.map((f, i) => `
      <div class="finding">
        <strong>${i + 1}. ${escapeHtml(f.title)}</strong>
        <span style="color:#6c7d76;font-size:10.5px;"> · ${escapeHtml(f.category)}${f.pageNumber !== null ? ` · ${isAr ? "صفحة" : "page"} ${f.pageNumber}` : ""}</span>
        ${f.evidence ? `<blockquote>${escapeHtml(f.evidence)}</blockquote>` : ""}
        <p>${escapeHtml(f.explanation)}</p>
        ${f.review ? `<p><strong>${isAr ? "محور المراجعة" : "Review focus"}:</strong> ${escapeHtml(f.review.focusLabel)}</p>
          ${f.review.signalText ? `<p><strong>${isAr ? "عبارة مرصودة" : "Matched phrase"}:</strong> ${escapeHtml(f.review.signalText)}</p>` : ""}
          <p><strong>${isAr ? "الأثر المحتمل" : "Possible impact"}:</strong> ${escapeHtml(f.review.impact)}</p>
          <p><strong>${isAr ? "خطوة مقترحة" : "Suggested next step"}:</strong> ${escapeHtml(f.review.nextStep)}</p>` : ""}
        <p><strong>${isAr ? "سؤال للمناقشة:" : "Suggested question:"}</strong> ${escapeHtml(f.question)}</p>
        ${f.references.length ? `<p style="font-size:11px;color:#35644a;"><strong>${isAr ? "مراجع قانونية:" : "Source references:"}</strong> ${f.references.map((r) => `${escapeHtml(r.title)} (${escapeHtml(r.citation)}, ${escapeHtml(r.checkedOn)})`).join(" · ")}</p>` : ""}
      </div>
    `).join("")}
  </section>

  <footer class="disclaimer">${escapeHtml(payload.disclaimer)}</footer>
</body>
</html>`;
  return openPrintWindow(html, title);
}
