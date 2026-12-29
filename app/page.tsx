"use client";

import { ChangeEvent, DragEvent, useCallback, useEffect, useRef, useState } from "react";
import { ContractChat } from "@/app/components/contract-chat";
import { GeneralChat } from "@/app/components/general-chat";
import { AccountControl } from "@/app/components/account-control";
import { ContractCreator } from "@/app/components/contract-creator";
import { MyContracts } from "@/app/components/my-contracts";
import { DownloadedReports } from "@/app/components/downloaded-reports";
import { SmartReview } from "@/app/components/smart-review";
import { OcrCorrection } from "@/app/components/ocr-correction";
import { ContractComparison } from "@/app/components/contract-comparison";
import { ObligationRegister } from "@/app/components/obligation-register";
import { PersonalPlaybook } from "@/app/components/personal-playbook";
import { getContractReviewInsight } from "@/lib/contract-review-insights";
import type { ContractFormData } from "@/lib/contract-generator";
import { openReviewReportPdfPrint } from "@/lib/pdf-export";

const paths = {
  scale: <><path d="m12 3 8 4-8 4-8-4 8-4Z"/><path d="m4 7 8 4 8-4M4 7v5l8 4 8-4v-5M4 12v5l8 4 8-4v-5"/></>,
  home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-7h6v7"/></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z"/></>,
  upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/></>,
  shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  close: <><path d="m18 6-12 12M6 6l12 12"/></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
  back: <><path d="m15 18-6-6 6-6"/><path d="M20 12H9"/></>,
  alert: <><path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 3h.01"/></>,
  plus: <><path d="M12 5v14M5 12h14"/></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></>,
  chat: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z"/></>,
  chevron: <path d="m9 18 6-6-6-6"/>,
};

function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

type ExtractionResult = { fileName: string; fileType: "PDF" | "DOCX"; text: string; pageProvenance: { pageNumber: number; source: "text-layer" | "ocr" | "text-layer+ocr" | "no-text"; ocrConfidence: number | null; ocrSkippedDueToPageLimit: boolean }[] | null; ocrReviewWarnings: { id: string; pageNumber: number; repeatedValue: string; correctionContext: string; evidence: string; message: string }[]; pageCount: number | null; truncated: boolean; needsOcr: boolean; ocrUsed: boolean; ocrLanguage: string | null; ocrConfidence: number | null; ocrLowConfidence: boolean; ocrPages: number[]; ocrPageLimitReached: boolean };
type AnalysisResult = { language: "ar" | "en"; jurisdiction: string; findings: { id: string; category: string; priority: "Review"; title: string; evidence: string; matchedText: string; startOffset: number; endOffset: number; pageNumber: number | null; explanation: string; question: string }[]; contractFacts: { id: string; category: "amount" | "date" | "payment-period"; label: string; value: string; evidence: string; pageNumber: number | null; startOffset: number; endOffset: number }[]; sections: { id: string; title: string; evidence: string; pageNumber: number | null; startOffset: number; endOffset: number }[]; parties: { id: string; roleLabel: string; value: string; evidence: string; pageNumber: number | null; startOffset: number; endOffset: number }[]; jurisdictionTerms: { id: string; type: "governing-law" | "forum"; value: string; evidence: string; pageNumber: number | null; startOffset: number; endOffset: number; possibleConflict: boolean }[]; obligations: { id: string; partyRole: string; dutyVerb: string; evidence: string; pageNumber: number | null; amountCandidates: string[]; timingCandidates: string[]; triggerCandidates: string[]; conditionCandidates: string[] }[]; legalReferences: { findingId: string; references: { sourceId: string; topic: string; title: string; citation: string; url: string; language: "Arabic" | "English"; effectiveFrom: string; checkedOn: string; issuingAuthority: string; issuingAuthorityAr: string; territorialScope: string; territorialScopeAr: string; publicationDate: string; versionDescription: string; versionDescriptionAr: string; versionStatus: string; statusCheckedOn: string; statusSourceUrl: string | null; sourceNote: string; sourceNoteAr: string; note: string }[]; unavailableReason: string | null }[]; legalResearchVerification: { findingId: string; catalogVersion: string; status: string; sourceTextRetrieved: false; legalClaimVerified: false; reason: string }[]; legalSourceCatalogVersion: string; summary: string; method: string; disclaimer: string };

function detectDocumentLanguage(text: string): "Arabic" | "English" | "Mixed" | "Undetermined" {
  const letters = text.match(/[\p{L}]/gu) ?? [];
  if (!letters.length) return "Undetermined";
  const arabic = letters.filter((letter) => /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/u.test(letter)).length;
  const ratio = arabic / letters.length;
  if (ratio >= 0.8) return "Arabic";
  if (ratio <= 0.2) return "English";
  return "Mixed";
}

function detectAnalysisLanguage(text: string): "ar" | "en" {
  const letters = text.match(/[\p{L}]/gu) ?? [];
  if (!letters.length) return "ar";
  const arabic = letters.filter((letter) => /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/u.test(letter)).length;
  return arabic / letters.length > 0.5 ? "ar" : "en";
}

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState("");
  const [ocrVerified, setOcrVerified] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [jurisdiction, setJurisdiction] = useState("Egypt");
  const [ocrLanguage, setOcrLanguage] = useState<"ara" | "eng" | "ara+eng">("ara+eng");
  const [responseLanguage, setResponseLanguage] = useState<"auto" | "ar" | "en">("auto");
  const [showReport, setShowReport] = useState(false);
  const [extraction, setExtraction] = useState<ExtractionResult | null>(null);
  const [reviewText, setReviewText] = useState("");
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [factCorrections, setFactCorrections] = useState<Record<string, string>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState("");
  const [workspaceMode, setWorkspaceMode] = useState<"choose" | "create" | "review" | "chat" | "contracts" | "saved-chat" | "reports">("choose");
  const [savedChatContract, setSavedChatContract] = useState<{ id: string; title: string; text: string; jurisdiction: string; language: "en" | "ar" } | null>(null);
  const [currentUser, setCurrentUser] = useState<{ id: string; email: string } | null>(null);
  const [authOpenSignal, setAuthOpenSignal] = useState(0);
  const [creatorInitialContract, setCreatorInitialContract] = useState<{ id: string; formData: ContractFormData } | null>(null);
  const [creatorKey, setCreatorKey] = useState(0);
  const [mobileNav, setMobileNav] = useState(false);
  const handleUserChange = useCallback((user: { id: string; email: string } | null) => {
    setCurrentUser(user);
  }, []);
  const [copied, setCopied] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [negotiationOpen, setNegotiationOpen] = useState(false);
  const [negotiationFindingId, setNegotiationFindingId] = useState("");
  const [negotiationGoal, setNegotiationGoal] = useState("");
  const [negotiationProposal, setNegotiationProposal] = useState("");
  const [negotiationRationale, setNegotiationRationale] = useState("");
  const [negotiationTradeoffs, setNegotiationTradeoffs] = useState("");
  const [negotiationQuestions, setNegotiationQuestions] = useState("");

  useEffect(() => () => {
    if (originalUrl) URL.revokeObjectURL(originalUrl);
  }, [originalUrl]);

  function resetNegotiation() {
    setNegotiationOpen(false);
    setNegotiationFindingId("");
    setNegotiationGoal("");
    setNegotiationProposal("");
    setNegotiationRationale("");
    setNegotiationTradeoffs("");
    setNegotiationQuestions("");
  }

  function acceptFile(candidate?: File) {
    if (!candidate) return;
    const allowed = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if (!(allowed.includes(candidate.type) || /\.(pdf|docx)$/i.test(candidate.name))) {
      setFileError("Choose a PDF or Word document.");
      return;
    }
    if (candidate.size > 20 * 1024 * 1024) {
      setFileError("This file is over 20 MB. Choose a smaller document.");
      return;
    }
    setFileError("");
    setFile(candidate);
    setOriginalUrl(URL.createObjectURL(candidate));
    setExtraction(null);
    setReviewText("");
    setAnalysis(null);
    setFactCorrections({});
    setShowReport(false);
    setOcrVerified(false);
    resetNegotiation();
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) { acceptFile(event.target.files?.[0]); }
  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    acceptFile(event.dataTransfer.files?.[0]);
  }

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(null);
    }
  }

  function downloadReviewReport() {
    if (!analysis || !extraction) return;
    const isArabic = analysis.language === "ar";
    const lines = [
      isArabic ? "# تقرير الفحص الأولي للعقد" : "# Initial contract screening report",
      "",
      `${isArabic ? "الملف" : "File"}: ${extraction.fileName}`,
      `${isArabic ? "الاختصاص المحدد" : "Selected jurisdiction"}: ${analysis.jurisdiction}`,
      `${isArabic ? "لغة التقرير" : "Report language"}: ${isArabic ? "العربية" : "English"}`,
      `${isArabic ? "طريقة الفحص" : "Screening method"}: ${analysis.method}`,
      `${isArabic ? "نسخة سجل المصادر" : "Legal source catalog version"}: ${analysis.legalSourceCatalogVersion}`,
      `${isArabic ? "النتيجة" : "Summary"}: ${analysis.summary}`,
      "",
      `## ${isArabic ? "حالة التحقق القانوني" : "Legal source verification status"}`,
      ...analysis.legalResearchVerification.map((item) => `- ${item.findingId}: ${isArabic ? "لم يُسترجع نص التشريع؛ لم يتم التحقق من أي ادعاء قانوني أو انطباقه." : `${item.status}: source text was not retrieved; no legal claim or applicability was verified.`} (${item.catalogVersion})`),
      "",
      ...(analysis.obligations.length ? [
        `## ${isArabic ? "التزامات مرشحة للتحقق" : "Obligation wording to verify"}`,
        ...analysis.obligations.flatMap((item) => [
          `- ${item.partyRole}: ${item.dutyVerb}${item.pageNumber !== null ? ` (${isArabic ? "صفحة" : "page"} ${item.pageNumber})` : ""}`,
          `  ${item.evidence}`,
          ...(item.amountCandidates.length ? [`  ${isArabic ? "مبالغ مرشحة" : "Amount candidates"}: ${item.amountCandidates.join(", ")}`] : []),
          ...(item.timingCandidates.length ? [`  ${isArabic ? "مواعيد مرشحة" : "Timing candidates"}: ${item.timingCandidates.join(", ")}`] : []),
          ...(item.triggerCandidates.length ? [`  ${isArabic ? "عبارات بدء مرشحة" : "Trigger wording candidates"}: ${item.triggerCandidates.join(" | ")}`] : []),
          ...(item.conditionCandidates.length ? [`  ${isArabic ? "شروط مرشحة" : "Condition candidates"}: ${item.conditionCandidates.join(" | ")}`] : []),
        ]),
        isArabic ? "هذه صياغات مرشحة وليست تأكيداً للمسؤولية القانونية." : "These are candidate wordings, not confirmation of legal responsibility.",
        "",
      ] : []),
      ...(analysis.contractFacts.length ? [
        `## ${isArabic ? "قيم مستخرجة للتحقق" : "Extracted values to verify"}`,
        ...analysis.contractFacts.flatMap((fact) => [
          `- ${fact.label}: ${fact.value}${fact.pageNumber !== null ? ` (${isArabic ? "صفحة" : "page"} ${fact.pageNumber})` : ""}`,
          ...(factCorrections[fact.id]?.trim() ? [`  ${isArabic ? "تصحيح المستخدم" : "User correction"}: ${factCorrections[fact.id].trim()}`] : []),
          `  ${isArabic ? "النص الأصلي المستخرج" : "Original extracted evidence"}: ${fact.evidence}`,
        ]),
        "",
      ] : []),
      ...(analysis.parties.length ? [
        `## ${isArabic ? "أطراف مرشحة" : "Party candidates"}`,
        ...analysis.parties.flatMap((party) => [
          `- ${party.roleLabel}: ${party.value}${party.pageNumber !== null ? ` (${isArabic ? "صفحة" : "page"} ${party.pageNumber})` : ""}`,
          `  ${party.evidence}`,
          `  ${isArabic ? "موضع النص" : "Text offsets"}: ${party.startOffset}–${party.endOffset}`,
        ]),
        "",
      ] : []),
      ...(analysis.jurisdictionTerms.length ? [
        `## ${isArabic ? "القانون والاختصاص المذكوران في النص" : "Governing law and forum wording"}`,
        ...analysis.jurisdictionTerms.flatMap((term) => [
          `- ${term.type}: ${term.value}${term.pageNumber !== null ? ` (${isArabic ? "صفحة" : "page"} ${term.pageNumber})` : ""}${term.possibleConflict ? (isArabic ? " — توجد صياغات أخرى مختلفة للمراجعة" : " — other differing statements need review") : ""}`,
          `  ${isArabic ? "موضع النص" : "Text offsets"}: ${term.startOffset}–${term.endOffset}`,
        ]),
        isArabic ? "هذه صياغات مرشحة واردة في النص، ولا تثبت القانون الواجب التطبيق أو صحة الاختصاص." : "These are candidate wordings in the document; they do not establish applicable law or a valid forum.",
        "",
      ] : []),
      ...(analysis.sections.length ? [
        `## ${isArabic ? "أقسام العقد المرصودة" : "Detected contract sections"}`,
        ...analysis.sections.flatMap((section) => [
          `- ${section.title}${section.pageNumber !== null ? ` (${isArabic ? "صفحة" : "page"} ${section.pageNumber})` : ""}`,
          `  ${section.evidence}`,
          `  ${isArabic ? "موضع النص" : "Text offsets"}: ${section.startOffset}–${section.endOffset}`,
        ]),
        "",
      ] : []),
      ...analysis.findings.flatMap((finding, index) => {
        const sourceResult = analysis.legalReferences.find((entry) => entry.findingId === finding.id);
        return [
          `## ${index + 1}. ${finding.title}`,
          `**${isArabic ? "الفئة" : "Category"}:** ${finding.category} · **${isArabic ? "الحالة" : "Status"}: ${isArabic ? "للمراجعة" : finding.priority}`,
          `**${isArabic ? "النص المستخرج" : "Extracted evidence"}:** ${finding.evidence || (isArabic ? "لم يتوفر اقتباس واضح." : "No clear evidence quote was available.")}`,
          `**${isArabic ? "موضع النص في الاستخراج (بداية شاملة ونهاية غير شاملة)" : "Extracted-text offsets (start inclusive, end exclusive)"}:** ${finding.startOffset}–${finding.endOffset}`,
          ...(finding.pageNumber !== null ? [`**${isArabic ? "صفحة المصدر" : "Source page"}:** ${finding.pageNumber}`] : []),
          `**${isArabic ? "التوضيح" : "Explanation"}:** ${finding.explanation}`,
          `**${isArabic ? "الأثر المحتمل" : "Possible impact"}:** ${getContractReviewInsight(finding.id, analysis.language, finding.evidence).impact}`,
          `**${isArabic ? "خطوة مقترحة" : "Suggested next step"}:** ${getContractReviewInsight(finding.id, analysis.language, finding.evidence).nextStep}`,
          `**${isArabic ? "سؤال للمناقشة" : "Question to discuss"}:** ${finding.question}`,
          ...(sourceResult?.references.length
            ? sourceResult.references.flatMap((reference) => [
              `**${isArabic ? "مرجع بحثي" : "Research reference"}:** [${reference.title} · ${reference.citation}](${reference.url})`,
              `**${isArabic ? "حالة المصدر" : "Source status"}:** ${isArabic ? reference.sourceNoteAr : `${reference.sourceNote} ${reference.note}`}`,
              `**${isArabic ? "بيانات النسخة والنطاق" : "Version and scope metadata"}:** ${reference.sourceId}; ${isArabic ? reference.versionDescriptionAr : reference.versionDescription}; ${isArabic ? "الجهة" : "Authority"}: ${isArabic ? reference.issuingAuthorityAr : reference.issuingAuthority}; ${isArabic ? "النطاق" : "Territory"}: ${isArabic ? reference.territorialScopeAr : reference.territorialScope}; ${isArabic ? "تاريخ التحقق من الحالة" : "Status checked"}: ${reference.statusCheckedOn}${reference.statusSourceUrl ? ` ([${isArabic ? "مصدر الحالة" : "status source"}](${reference.statusSourceUrl}))` : ""}`,
              `**${isArabic ? "تاريخ التحقق" : "Checked on"}:** ${reference.checkedOn}`,
            ])
            : [`**${isArabic ? "المراجع" : "References"}:** ${isArabic ? "لم يتم التحقق من مصدر محدد لهذا الموضوع في الاختصاص المختار ضمن السجل الحالي." : sourceResult?.unavailableReason ?? "No connected reference."}`]),
          "",
        ];
      }),
      `## ${isArabic ? "حدود التقرير" : "Report limitations"}`,
      analysis.disclaimer,
      isArabic
        ? "نتائج الفحص الأولي ومراجع البحث لا تمثل رأياً قانونياً ولا تثبت صحة النص المستخرج أو انطباق أي قانون. راجع المستند الأصلي واستشر محامياً مؤهلاً."
        : "Screening findings and research references are not legal advice and do not establish that extracted text is accurate or that a law applies. Check the original document and consult a qualified lawyer.",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = extraction.fileName.replace(/\.[^.]+$/u, "").replace(/[^\p{L}\p{N}-]+/gu, "-").replace(/^-|-$/gu, "").slice(0, 80) || "contract-review";
    link.href = url;
    link.download = `${safeName}-review.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function computeMissingClauses(result: AnalysisResult): string[] {
    const isAr = result.language === "ar";
    const foundIds = new Set(result.findings.map((f) => f.id));
    const hasParties = result.parties.length > 0;
    const hasPayment = result.contractFacts.some((f) => f.category === "amount" || f.category === "payment-period");
    const hasDates = result.contractFacts.some((f) => f.category === "date");
    const missing: string[] = [];
    if (!hasParties) missing.push(isAr ? "أسماء وتفاصيل الأطراف واضحة" : "Clear party names and identification details");
    if (!hasPayment) missing.push(isAr ? "قيمة المقابل المالي أو شروط الدفع" : "Payment amount or payment schedule terms");
    if (!hasDates) missing.push(isAr ? "تواريخ البدء أو الانتهاء أو التسليم" : "Start, end, or delivery dates");
    if (!foundIds.has("termination")) missing.push(isAr ? "بند إنهاء العقد ومدة الإخطار" : "Termination rights and notice period");
    if (!foundIds.has("confidentiality")) missing.push(isAr ? "بند السرية وحماية المعلومات" : "Confidentiality / non-disclosure clause");
    if (!foundIds.has("ownership")) missing.push(isAr ? "بند ملكية حقوق الملكية الفكرية" : "Intellectual property ownership clause");
    if (!foundIds.has("disputes") && result.jurisdictionTerms.length === 0) missing.push(isAr ? "بند القانون الواجب التطبيق وتسوية المنازعات" : "Governing law and dispute resolution clause");
    return missing;
  }

  async function logReviewReport(fileName: string, summary: string, payload: Record<string, unknown>) {
    if (!currentUser) return;
    try {
      await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportType: "review",
          fileName,
          jurisdiction: analysis?.jurisdiction ?? jurisdiction,
          language: analysis?.language ?? "en",
          summary,
          payload,
        }),
      });
    } catch {
      // Non-blocking
    }
  }

  function downloadReviewPdf() {
    if (!analysis || !extraction) return;
    const missingClauses = computeMissingClauses(analysis);
    const payload = {
      fileName: extraction.fileName,
      jurisdiction: analysis.jurisdiction,
      language: analysis.language,
      summary: analysis.summary,
      catalogVersion: analysis.legalSourceCatalogVersion,
      missingClauses,
      importantDates: analysis.contractFacts.filter((f) => f.category === "date").map((f) => ({ label: f.label, value: f.value, pageNumber: f.pageNumber })),
      paymentFacts: analysis.contractFacts.filter((f) => f.category === "amount" || f.category === "payment-period").map((f) => ({ label: f.label, value: f.value, pageNumber: f.pageNumber })),
      findings: analysis.findings.map((f) => {
        const refEntry = analysis.legalReferences.find((entry) => entry.findingId === f.id);
        return {
          title: f.title,
          category: f.category,
          evidence: f.evidence,
          explanation: f.explanation,
          question: f.question,
          review: getContractReviewInsight(f.id, analysis.language, f.evidence),
          pageNumber: f.pageNumber,
          references: (refEntry?.references ?? []).map((r) => ({ title: r.title, citation: r.citation, url: r.url, checkedOn: r.checkedOn })),
        };
      }),
      disclaimer: analysis.disclaimer,
    };
    const opened = openReviewReportPdfPrint(payload);
    if (opened) {
      void logReviewReport(`${extraction.fileName}-review.pdf`, analysis.summary, { reviewPdf: payload });
    }
  }

  function downloadNegotiationBrief() {
    if (!analysis || !extraction || !negotiationGoal.trim() || !negotiationProposal.trim()) return;
    const finding = analysis.findings.find((item) => item.id === negotiationFindingId) ?? analysis.findings[0];
    if (!finding) return;
    const isArabic = analysis.language === "ar";
    const referenceItems = analysis.legalReferences.find((item) => item.findingId === finding.id)?.references ?? [];
    const lines = [
      isArabic ? "# مذكرة نقاش تفاوضي" : "# Negotiation discussion brief",
      "",
      `${isArabic ? "المستند" : "Document"}: ${extraction.fileName}`,
      `${isArabic ? "الاختصاص المختار" : "Selected jurisdiction"}: ${analysis.jurisdiction}`,
      `${isArabic ? "البند" : "Clause topic"}: ${finding.title}`,
      `${isArabic ? "الصفحة" : "Source page"}: ${finding.pageNumber ?? (isArabic ? "غير محددة" : "Not available")}`,
      "",
      `## ${isArabic ? "النص المستخرج" : "Extracted wording"}`,
      finding.evidence,
      "",
      `## ${isArabic ? "هدفك في التفاوض" : "Your negotiation goal"}`,
      negotiationGoal.trim(),
      `## ${isArabic ? "صياغة اقترحتها أنت" : "Your proposed wording"}`,
      negotiationProposal.trim(),
      `## ${isArabic ? "سبب الاقتراح" : "Why you are proposing this"}`,
      negotiationRationale.trim() || (isArabic ? "لم يحدد." : "Not provided."),
      `## ${isArabic ? "المقايضات أو الآثار" : "Tradeoffs or effects to discuss"}`,
      negotiationTradeoffs.trim() || (isArabic ? "لم تحدد." : "Not provided."),
      `## ${isArabic ? "أسئلة ونقاط غير محسومة" : "Questions and unresolved points"}`,
      negotiationQuestions.trim() || (isArabic ? "لم تحدد." : "Not provided."),
      "",
      ...(referenceItems.length ? [`## ${isArabic ? "روابط بحثية مرتبطة بالبند" : "Research links connected to this topic"}`, ...referenceItems.map((item) => `- [${item.title} · ${item.citation}](${item.url})`), ""] : []),
      `## ${isArabic ? "مهم" : "Important"}`,
      isArabic
        ? "هذه مذكرة تفاوض من إعداد المستخدم وليست صياغة مولدة أو معتمدة قانونياً. لم يتم التحقق من انطباق القانون أو صلاحية الاقتراح. راجع النص الأصلي واستشر محامياً مؤهلاً قبل اعتماد أي تعديل."
        : "This discussion brief contains wording provided by the user; it is not AI-generated or legally approved. Applicable law and proposal validity were not verified. Check the original and consult a qualified lawyer before adopting any change.",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = extraction.fileName.replace(/\.[^.]+$/u, "").replace(/[^\p{L}\p{N}-]+/gu, "-").replace(/^-|-$/gu, "").slice(0, 80) || "contract";
    link.href = url;
    link.download = `${safeName}-negotiation-brief.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function extractContract() {
    if (!file) return;
    setIsExtracting(true);
    setExtractError("");
    const body = new FormData();
    body.set("file", file);
    body.set("ocrLanguage", ocrLanguage);
    try {
      const response = await fetch("/api/extract", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "We could not extract text from that file.");
      setExtraction(result as ExtractionResult);
      setReviewText((result as ExtractionResult).text);
      setAnalysis(null);
      setShowReport(false);
      setOcrVerified(false);
      resetNegotiation();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setExtractError(error instanceof Error ? error.message : "The extraction request failed. Try again.");
    } finally {
      setIsExtracting(false);
    }
  }

  async function analyzeExtractedContract() {
    if (!reviewText.trim()) return;
    setIsAnalyzing(true);
    setAnalysisError("");
    setAnalysis(null);
    resetNegotiation();
    const selectedLanguage = responseLanguage === "auto" ? detectAnalysisLanguage(reviewText) : responseLanguage;
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: reviewText, language: selectedLanguage, jurisdiction }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "The document could not be analyzed.");
      setAnalysis(result as AnalysisResult);
      setFactCorrections({});
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "The analysis request failed. Try again.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  const detectedLanguage = extraction ? detectDocumentLanguage(reviewText) : "Undetermined";
  const effectiveResponseLanguage = responseLanguage === "auto"
    ? detectAnalysisLanguage(extraction?.text ?? "") === "ar" ? "Arabic" : "English"
    : responseLanguage === "ar" ? "Arabic" : "English";
  const negotiationFinding = analysis?.findings.find((finding) => finding.id === negotiationFindingId) ?? analysis?.findings[0];

  return (
    <main className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <a className="brand" href="#home" aria-label="LegalMind home"><span className="brand-mark"><Icon name="scale" size={22}/></span><span>legal<span className="brand-light">mind</span><small>LEGAL CLARITY, MADE SIMPLE</small></span></a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          <button className={`nav-link nav-button ${workspaceMode === "choose" ? "active" : ""}`} onClick={() => { setWorkspaceMode("choose"); setShowReport(false); setMobileNav(false); }}><Icon name="home"/>Overview</button>
          <button className={`nav-link nav-button ${workspaceMode === "create" ? "active" : ""}`} onClick={() => { setCreatorInitialContract(null); setCreatorKey((k) => k + 1); setWorkspaceMode("create"); setShowReport(false); setMobileNav(false); }}><Icon name="plus"/>Create contract</button>
          <button className={`nav-link nav-button ${workspaceMode === "review" || showReport || extraction ? "active" : ""}`} onClick={() => { setWorkspaceMode("review"); setShowReport(false); setMobileNav(false); }}><Icon name="file"/>Review contract</button>
          <button className={`nav-link nav-button ${workspaceMode === "chat" ? "active" : ""}`} onClick={() => { setWorkspaceMode("chat"); setShowReport(false); setMobileNav(false); }}><Icon name="chat"/>AI legal chat</button>
          <button className={`nav-link nav-button ${workspaceMode === "contracts" || workspaceMode === "saved-chat" ? "active" : ""}`} onClick={() => { setWorkspaceMode("contracts"); setShowReport(false); setMobileNav(false); }}><Icon name="scale"/>My contracts</button>
          <button className={`nav-link nav-button ${workspaceMode === "reports" ? "active" : ""}`} onClick={() => { setWorkspaceMode("reports"); setShowReport(false); setMobileNav(false); }}><Icon name="clock"/>Downloaded reports</button>
        </nav>
        <div className="sidebar-bottom"><div className="privacy-card"><span className="privacy-icon"><Icon name="shield" size={18}/></span><strong>Consent-first storage</strong><p>Accounts use secure hashed sessions. Contracts and chats are stored only when you opt in.</p><span className="privacy-more">Supabase Postgres or local SQLite</span></div><a className="nav-link settings-link" href="#privacy"><Icon name="shield"/>Privacy &amp; security</a></div>
      </aside>

      <section className="main-panel" id="home">
        <header className="topbar"><button className="mobile-menu" aria-label="Toggle navigation" onClick={() => setMobileNav(!mobileNav)}><Icon name="menu"/></button><div className="breadcrumb">Workspace <span>/</span> <strong>{showReport ? "Contract report" : extraction ? "Extracted text" : workspaceMode === "saved-chat" ? "Saved contract chat" : workspaceMode === "chat" ? "AI legal chat" : workspaceMode === "create" ? "Create contract" : workspaceMode === "contracts" ? "My contracts" : workspaceMode === "reports" ? "Downloaded reports" : workspaceMode === "review" ? "Contract review" : "Dashboard"}</strong></div><div className="topbar-right"><span className="secure-status"><i/> {currentUser ? "Signed in" : "Guest mode"}</span><button className="help-link" onClick={() => document.getElementById("help")?.scrollIntoView({ behavior: "smooth" })}>Help center <span>↗</span></button><AccountControl onUserChange={handleUserChange} openSignal={authOpenSignal}/></div></header>

        <div className={`content ${showReport || extraction ? "report-content" : ""}`}>
          {workspaceMode === "choose" ? (
            <section className="mode-picker counsel-dashboard">
              <div className="dashboard-hero">
                <div className="dashboard-hero-copy">
                  <div className="hero-kicker"><span/> COUNSEL WORKSPACE <span className="hero-kicker-rule"/></div>
                  <h1>{currentUser ? <>Welcome back,<br/><em>counsel.</em></> : <>Make the next<br/><em>move with clarity.</em></>}</h1>
                  <p>Draft with structure. Review with evidence. Keep every agreement moving from first draft to final sign-off.</p>
                  <div className="hero-actions">
                    <button className="hero-primary" onClick={() => { setCreatorInitialContract(null); setCreatorKey((k) => k + 1); setWorkspaceMode("create"); }}>Draft an agreement <Icon name="arrow" size={18}/></button>
                    <button className="hero-secondary" onClick={() => setWorkspaceMode("review")}>Review a document <Icon name="file" size={17}/></button>
                  </div>
                  <div className="hero-footnote"><Icon name="shield" size={15}/> Private workspace <span/> Built for bilingual legal work</div>
                </div>
                <div className="hero-document" aria-label="Illustration of a structured contract review">
                  <div className="hero-document-orbit orbit-one"/><div className="hero-document-orbit orbit-two"/>
                  <div className="document-sheet">
                    <div className="document-sheet-top"><span className="document-monogram"><Icon name="scale" size={17}/></span><span>AGREEMENT<br/>REVIEW</span><i/></div>
                    <div className="document-line document-line-title"/><div className="document-line short"/><div className="document-gap"/>
                    <div className="document-section-label">KEY TERMS</div><div className="document-line"/><div className="document-line medium"/><div className="document-line short"/>
                    <div className="document-marked"><span/><div><b>Clause to review</b><i/><i/></div></div>
                    <div className="document-line medium"/><div className="document-line short"/>
                    <div className="document-signature"><span>PARTIES</span><span>DATE</span></div>
                  </div>
                  <div className="review-seal"><Icon name="check" size={17}/><span>Evidence<br/>linked</span></div>
                  <div className="hero-doc-caption"><span>LEGALMIND / 01</span><span>STRUCTURED REVIEW</span></div>
                </div>
              </div>

              <div className="dashboard-section-head"><div><span className="section-index">01 / WORKFLOW</span><h2>Where would you like to begin?</h2></div><p>Choose a task to open its dedicated workspace.</p></div>
              <div className="workflow-grid">
                <button className="workflow-card workflow-card-primary" onClick={() => { setCreatorInitialContract(null); setCreatorKey((k) => k + 1); setWorkspaceMode("create"); }}>
                  <span className="workflow-number">01</span><span className="workflow-icon"><Icon name="plus" size={22}/></span><span className="workflow-tag">DRAFTING DESK</span>
                  <strong>Create a contract</strong><span className="workflow-description">Build a structured agreement from guided terms, then review and export the draft.</span><span className="workflow-link">Open drafting desk <Icon name="arrow" size={16}/></span>
                </button>
                <button className="workflow-card workflow-card-primary" onClick={() => setWorkspaceMode("review")}>
                  <span className="workflow-number">02</span><span className="workflow-icon"><Icon name="file" size={22}/></span><span className="workflow-tag">REVIEW DESK</span>
                  <strong>Review an agreement</strong><span className="workflow-description">Extract PDF or Word text, verify it, and inspect screening findings with source evidence.</span><span className="workflow-link">Open review desk <Icon name="arrow" size={16}/></span>
                </button>
              </div>

              <div className="workspace-tools">
                <div className="tools-heading"><span className="section-index">02 / YOUR TOOLS</span><span>Quick access</span></div>
                <button onClick={() => setWorkspaceMode("chat")}><span className="tool-icon"><Icon name="chat" size={19}/></span><span><b>Legal assistant</b><small>Ask a question or explore a clause</small></span><Icon name="chevron" size={17}/></button>
                <button onClick={() => setWorkspaceMode("contracts")}><span className="tool-icon"><Icon name="scale" size={19}/></span><span><b>Contract vault</b><small>Open agreements saved to your account</small></span><Icon name="chevron" size={17}/></button>
                <button onClick={() => setWorkspaceMode("reports")}><span className="tool-icon"><Icon name="clock" size={19}/></span><span><b>Report archive</b><small>Return to exported reviews and drafts</small></span><Icon name="chevron" size={17}/></button>
                <aside className="tools-trust"><Icon name="shield" size={21}/><div><b>Work with a clear record</b><p>Review findings keep the related contract wording close by, so you can check the evidence before acting.</p></div></aside>
              </div>
              <p className="mode-note"><Icon name="shield" size={16}/> LegalMind supports drafting and initial screening. Confirm findings and final wording with qualified local counsel.</p>
            </section>
          ) : workspaceMode === "create" ? (
            <>
              <button className="back-link" onClick={() => setWorkspaceMode("choose")}><Icon name="back" size={17}/> Back to dashboard</button>
              <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> GUIDED CONTRACT CREATOR</div><h1>Create a professional<br/><em>contract draft.</em></h1><p className="welcome-copy">Collect every essential detail, preview numbered clauses with legal source citations, flag missing fields, and export a polished PDF.</p></div></section>
              <ContractCreator
                key={creatorKey}
                signedIn={Boolean(currentUser)}
                initialContract={creatorInitialContract}
                onRequireSignIn={() => setAuthOpenSignal((n) => n + 1)}
              />
            </>
          ) : workspaceMode === "chat" ? (
            <>
              <button className="back-link" onClick={() => setWorkspaceMode("choose")}><Icon name="back" size={17}/> Back to dashboard</button>
              <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> AI LEGAL ASSISTANT</div><h1>Ask LegalMind<br/><em>anything.</em></h1><p className="welcome-copy">Continuous bilingual AI chat with history, retry support, and transparent provider limits.</p></div></section>
              <GeneralChat signedIn={Boolean(currentUser)}/>
            </>
          ) : workspaceMode === "contracts" ? (
            <>
              <button className="back-link" onClick={() => setWorkspaceMode("choose")}><Icon name="back" size={17}/> Back to dashboard</button>
              <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> CONTRACT VAULT</div><h1>My <em>contracts.</em></h1><p className="welcome-copy">Manage contracts you explicitly chose to store in your private account database.</p></div></section>
              <MyContracts
                signedIn={Boolean(currentUser)}
                onRequireSignIn={() => setAuthOpenSignal((n) => n + 1)}
                onAskAboutContract={(contract) => { setSavedChatContract(contract); setWorkspaceMode("saved-chat"); }}
                onOpenInCreator={(contract) => {
                  setCreatorInitialContract(contract);
                  setCreatorKey((k) => k + 1);
                  setWorkspaceMode("create");
                }}
              />
            </>
          ) : workspaceMode === "saved-chat" && savedChatContract ? (
            <>
              <button className="back-link" onClick={() => setWorkspaceMode("contracts")}><Icon name="back" size={17}/> Back to contract vault</button>
              <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> CONTRACT GROUNDED CHAT</div><h1>Ask about <em>this agreement.</em></h1><p className="welcome-copy">Answers are grounded in passages from “{savedChatContract.title}”. Check the cited text in context before relying on an answer.</p></div></section>
              <ContractChat extractedText={savedChatContract.text} language={savedChatContract.language} jurisdiction={savedChatContract.jurisdiction} contractFileName={savedChatContract.title} signedIn={Boolean(currentUser)}/>
            </>
          ) : workspaceMode === "reports" ? (
            <>
              <button className="back-link" onClick={() => setWorkspaceMode("choose")}><Icon name="back" size={17}/> Back to dashboard</button>
              <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> REPORT ARCHIVE</div><h1>Downloaded <em>reports.</em></h1><p className="welcome-copy">History of review reports and contract drafts exported while signed in.</p></div></section>
              <DownloadedReports
                signedIn={Boolean(currentUser)}
                onRequireSignIn={() => setAuthOpenSignal((n) => n + 1)}
              />
            </>
          ) : !showReport && !extraction ? <>
            <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> YOUR CONTRACT, CLEARER</div><h1>Know what you’re<br className="desktop-break"/> <em>signing.</em></h1><p className="welcome-copy">Extract a PDF or DOCX, review the text, then run a bilingual first-pass clause screen with linked legal-source leads.</p></div><div className="welcome-stamp"><div className="stamp-icon"><Icon name="scale" size={25}/></div><div><strong>Made for freelancers</strong><span>Starting with Egypt</span></div></div></section>
            <section className="review-card" id="review"><div className="card-heading"><div><div className="step-label"><span>01</span> START A REVIEW</div><h2>Let’s look at your contract.</h2><p>Upload a document to extract its text and screen selected clause topics.</p></div><div className="document-illustration"><div className="doc-back"/><div className="doc-front"><span/><span/><span/><b/></div><div className="doc-check"><Icon name="check" size={15}/></div></div></div>
              <div className={`upload-zone ${dragging ? "dragging" : ""} ${file ? "has-file" : ""}`} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}><input ref={inputRef} className="visually-hidden" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={onFileChange}/>{file ? <><div className="upload-icon file-ready"><Icon name="file" size={22}/></div><div className="upload-text"><strong>{file.name}</strong><span>{(file.size / (1024 * 1024)).toFixed(2)} MB · Ready to send to this app</span></div><button className="remove-file" onClick={() => { setFile(null); setExtraction(null); if (inputRef.current) inputRef.current.value = ""; }} aria-label="Remove selected file"><Icon name="close" size={17}/></button></> : <><div className="upload-icon"><Icon name="upload" size={21}/></div><div className="upload-text"><strong>Drop your contract here, or <button className="browse-button" onClick={() => inputRef.current?.click()}>browse files</button></strong><span>PDF or DOCX document · Up to 20 MB</span></div></>}</div>
              {fileError && <p className="file-error" role="alert">{fileError}</p>}
              <div className="review-options"><div className="review-field"><label className="field-label" htmlFor="jurisdiction">JURISDICTION FOR FUTURE REVIEW</label><div className="select-wrap"><select id="jurisdiction" value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)}><option>Egypt</option><option>United Arab Emirates</option><option>I’m not sure</option></select><span className="select-caret">⌄</span></div></div><div className="review-field"><label className="field-label" htmlFor="ocr-language">OCR LANGUAGE IF NEEDED</label><div className="select-wrap"><select id="ocr-language" value={ocrLanguage} onChange={(event) => setOcrLanguage(event.target.value as "ara" | "eng" | "ara+eng")}><option value="ara+eng">Arabic + English</option><option value="ara">Arabic</option><option value="eng">English</option></select><span className="select-caret">⌄</span></div></div><button className="primary-button" disabled={!file || isExtracting} onClick={() => void extractContract()}>{isExtracting ? "Extracting text…" : "Extract contract text"} {!isExtracting && <Icon name="arrow" size={17}/>}</button></div>
              {extractError && <p className="file-error" role="alert">{extractError}</p>}
              <div className="card-foot"><span><Icon name="shield" size={15}/> Sent to this app server for processing; not saved</span><span className="selected-law">Selected jurisdiction: {jurisdiction}</span></div>
            </section>
            <section className="below-grid" id="review-guide"><article className="how-card"><div className="step-label"><span>02</span> WHAT A REVIEW CAN SHOW</div><h3>Clarity, in three steps.</h3><div className="steps"><div className="mini-step"><span className="mini-number">1</span><div><strong>Understand the terms</strong><p>See key points explained in plain language.</p></div></div><div className="mini-step"><span className="mini-number">2</span><div><strong>Spot what to discuss</strong><p>Find clauses that may deserve a closer look.</p></div></div><div className="mini-step"><span className="mini-number">3</span><div><strong>Know what to ask</strong><p>Prepare useful questions before you sign.</p></div></div></div></article><article className="trust-card" id="privacy"><div className="trust-top"><div className="trust-icon"><Icon name="shield" size={20}/></div><span className="trust-tag">PROTOTYPE</span></div><h3>How your document is handled</h3><p>The selected file is sent to this app server for extraction. Extracted text is then sent to the screening endpoint; the result stays in the current browser session. This prototype does not save documents or reviews.</p><a href="#privacy">Privacy comes first <Icon name="arrow" size={14}/></a><div className="trust-decoration"/></article></section>
          </> : showReport ? <>
            <button className="back-link" onClick={() => setShowReport(false)}><Icon name="back" size={17}/> {analysis?.language === "ar" ? "العودة إلى النص المستخرج" : "Back to extracted text"}</button>
            {analysis && extraction ? <>
              <div className="report-title-row"><div><div className="eyebrow"><span className="eyebrow-line"/> {analysis.language === "ar" ? "تقرير مراجعة العقد" : "CONTRACT REVIEW REPORT"}</div><h1>{analysis.language === "ar" ? <>تقرير <em>المراجعة.</em></> : <>Review <em>report.</em></>}</h1><p className="welcome-copy">{analysis.language === "ar" ? "فحص أولي مبني على النص المستخرج من مستندك." : "Initial screening based on text extracted from your document."}</p></div><div className="report-actions"><button className="secondary-button" disabled={!analysis.findings.length} onClick={() => setNegotiationOpen(!negotiationOpen)}>{analysis.language === "ar" ? "إعداد مذكرة تفاوض" : "Prepare negotiation brief"}</button><button className="secondary-button" onClick={downloadReviewReport}>{analysis.language === "ar" ? "تنزيل Markdown" : "Download Markdown"}</button><button className="primary-button" onClick={downloadReviewPdf}>{analysis.language === "ar" ? "تنزيل PDF" : "Download PDF"}</button></div></div>
              {(() => {
                const missingClauses = computeMissingClauses(analysis);
                return missingClauses.length ? (
                  <div className="preview-missing-box" dir={analysis.language === "ar" ? "rtl" : "ltr"} lang={analysis.language}>
                    <strong>{analysis.language === "ar" ? "بنود مهمة قد تكون ناقصة أو غير مرصودة:" : "Potentially missing or undetected clauses:"}</strong>
                    <ul>{missingClauses.map((item) => <li key={item}>{item}</li>)}</ul>
                  </div>
                ) : null;
              })()}
              <div className="processing-notice"><span className="processing-notice-icon"><Icon name="shield" size={17}/></span><div><strong>{analysis.language === "ar" ? "نتائج فحص أولي وليست رأياً قانونياً." : "These are initial screening results, not legal advice."}</strong><p>{analysis.language === "ar" ? "راجع النص الأصلي والمراجع المرتبطة، واستشر محامياً مؤهلاً قبل اتخاذ قرار قانوني." : "Check the original text and linked references, and consult a qualified lawyer before making a legal decision."}</p></div></div>
              <section className="report-meta-card extraction-meta"><div className="report-file-icon"><Icon name="file" size={19}/></div><div className="report-file-name"><strong>{extraction.fileName}</strong><span>{extraction.fileType} · {extraction.text.length.toLocaleString()} {analysis.language === "ar" ? "حرفاً مستخرجاً" : "extracted characters"}</span></div><div className="meta-divider"/><div className="report-law"><span>{analysis.language === "ar" ? "الاختصاص المختار" : "SELECTED JURISDICTION"}</span><strong>{analysis.jurisdiction}</strong></div><div className="report-date"><span>{analysis.language === "ar" ? "لغة التقرير" : "REPORT LANGUAGE"}</span><strong>{analysis.language === "ar" ? "العربية" : "English"}</strong></div></section>
              <SmartReview findings={analysis.findings} language={analysis.language} jurisdiction={analysis.jurisdiction}/>
              <section className="analysis-results" dir={analysis.language === "ar" ? "rtl" : "ltr"} lang={analysis.language}>{extraction.ocrReviewWarnings.map((warning) => <div className="ocr-notice" role="alert" key={warning.id}><Icon name="alert" size={17}/><div><strong>{analysis.language === "ar" ? `تحقق من الرقم المتكرر في الصفحة ${warning.pageNumber}` : `Check the repeated number on page ${warning.pageNumber}`}</strong><p>{warning.message}</p><blockquote>{warning.evidence}</blockquote></div></div>)}{analysis.contractFacts.length ? <section className="contract-facts-card"><div className="step-label"><span>02</span> {analysis.language === "ar" ? "قيم مستخرجة" : "EXTRACTED VALUES"}</div><h2>{analysis.language === "ar" ? "تحقق من المبالغ والتواريخ والمهل" : "Check amounts, dates, and payment periods"}</h2><ul>{analysis.contractFacts.map((fact) => <li key={fact.id}><div><strong>{fact.label}: {fact.value}</strong>{fact.pageNumber !== null && <span className="fact-source-page">{analysis.language === "ar" ? `الصفحة ${fact.pageNumber}` : `Page ${fact.pageNumber}`}</span>}</div><p>{analysis.language === "ar" ? "النص المستخرج من المصدر:" : "Original extracted evidence:"} {fact.evidence}</p><label className="fact-correction-label">{analysis.language === "ar" ? "تصحيحك (اختياري)" : "Your correction (optional)"}<input type="text" value={factCorrections[fact.id] ?? ""} onChange={(event) => setFactCorrections((current) => ({ ...current, [fact.id]: event.target.value }))} maxLength={300} placeholder={fact.value}/></label>{factCorrections[fact.id]?.trim() && <p className="fact-correction-value">{analysis.language === "ar" ? "التصحيح الذي أدخلته:" : "Your entered correction:"} {factCorrections[fact.id].trim()}</p>}</li>)}</ul><p className="fact-limit-note">{analysis.language === "ar" ? "هذه قيم مرشحة مستخرجة من النص وليست تأكيداً لمعناها أو انطباقها. راجع المستند الأصلي." : "These are candidate values found in the text, not confirmation of their meaning or applicability. Check the original document."}</p></section> : null}
            {analysis.obligations.length ? <section className="contract-facts-card"><div className="step-label"><span>03</span> {analysis.language === "ar" ? "التزامات مرشحة" : "OBLIGATION CANDIDATES"}</div><h2>{analysis.language === "ar" ? "راجع من يفعل ماذا ومتى" : "Review who does what and when"}</h2><ul>{analysis.obligations.map((item) => <li key={item.id}><div><strong>{item.partyRole}: {item.dutyVerb}</strong>{item.pageNumber !== null && <span className="fact-source-page">{analysis.language === "ar" ? `الصفحة ${item.pageNumber}` : `Page ${item.pageNumber}`}</span>}</div><p>{item.evidence}</p>{item.amountCandidates.length > 0 && <p>{analysis.language === "ar" ? "مبالغ مرشحة" : "Amount candidates"}: {item.amountCandidates.join(", ")}</p>}{item.timingCandidates.length > 0 && <p>{analysis.language === "ar" ? "مواعيد مرشحة" : "Timing candidates"}: {item.timingCandidates.join(", ")}</p>}{item.triggerCandidates.length > 0 && <p>{analysis.language === "ar" ? "عبارات بدء مرشحة" : "Trigger wording"}: {item.triggerCandidates.join(" | ")}</p>}{item.conditionCandidates.length > 0 && <p>{analysis.language === "ar" ? "شروط مرشحة" : "Condition wording"}: {item.conditionCandidates.join(" | ")}</p>}</li>)}</ul><p className="fact-limit-note">{analysis.language === "ar" ? "هذه صياغات مرشحة مستخرجة آلياً وليست تأكيداً للمسؤولية القانونية أو تفسيراً للالتزام. راجع النص الأصلي." : "These are automatically detected candidate wordings, not confirmation or interpretation of legal responsibility. Check the original text."}</p></section> : null}\n            <section className="contract-facts-card"><div className="step-label"><span>04</span> {analysis.language === "ar" ? "هيكل العقد" : "CONTRACT OUTLINE"}</div><h2>{analysis.language === "ar" ? "عناوين الأقسام المكتشفة" : "Detected section headings"}</h2><ul>{analysis.sections.map((section) => <li key={section.id}><div><strong>{section.title}</strong>{section.pageNumber !== null && <span className="fact-source-page">{analysis.language === "ar" ? `الصفحة ${section.pageNumber}` : `Page ${section.pageNumber}`}</span>}</div><p>{section.evidence}</p><span className="fact-source-page">{analysis.language === "ar" ? "موضع النص" : "Text offsets"}: {section.startOffset}–{section.endOffset}</span></li>)}</ul><p className="fact-limit-note">{analysis.language === "ar" ? "العناوين مستخرجة من تنسيق النص فقط؛ قد لا تكون كاملة أو صحيحة. راجع المستند الأصلي." : "Headings are detected from text formatting only; they may be incomplete or incorrect. Check the original document."}</p></section><section className="contract-facts-card"><div className="step-label"><span>05</span> {analysis.language === "ar" ? "الأطراف المرشحة" : "PARTY CANDIDATES"}</div><h2>{analysis.language === "ar" ? "أسماء واردة بجوار تسميات الأطراف" : "Names stated beside party labels"}</h2><ul>{analysis.parties.map((party) => <li key={party.id}><div><strong>{party.roleLabel}: {party.value}</strong>{party.pageNumber !== null && <span className="fact-source-page">{analysis.language === "ar" ? `الصفحة ${party.pageNumber}` : `Page ${party.pageNumber}`}</span>}</div><p>{party.evidence}</p><span className="fact-source-page">{analysis.language === "ar" ? "موضع النص" : "Text offsets"}: {party.startOffset}–{party.endOffset}</span></li>)}</ul><p className="fact-limit-note">{analysis.language === "ar" ? "هذه أسماء مرشحة واردة بالنص وليست تحققاً من الهوية أو الصفة القانونية. راجع المستند الأصلي." : "These are candidate names stated in the text, not verification of identity or legal capacity. Check the original document."}</p></section>{analysis.jurisdictionTerms.length > 0 && <section className="contract-facts-card"><div className="step-label"><span>06</span> LAW AND FORUM WORDING</div><h2>Terms stated in the document</h2>{analysis.jurisdictionTerms.some((term) => term.possibleConflict) && <div className="ocr-notice" role="alert">{analysis.language === "ar" ? "توجد صياغات مختلفة للقانون الحاكم أو المحكمة. راجع كل موضع في سياقه؛ هذا تنبيه نصي وليس تحديداً لتعارض قانوني." : "The document contains differing governing-law or forum wording. Review each cited passage in context; this is not a legal conflict determination."}</div>}<ul>{analysis.jurisdictionTerms.map((term) => <li key={term.id}><div><strong>{term.type}: {term.value}</strong>{term.pageNumber !== null && <span className="fact-source-page">Page {term.pageNumber}</span>}</div><p>{term.evidence}</p><span className="fact-source-page">Text offsets: {term.startOffset}–{term.endOffset}</span></li>)}</ul><p className="fact-limit-note">Candidate wording only. It does not establish applicable law or a valid forum. Check the original and consult qualified counsel.</p></section>}<div className="analysis-results-heading"><div><div className="step-label"><span>01</span> {analysis.language === "ar" ? "فحص أولي" : "INITIAL SCREENING"}</div><h2>{analysis.language === "ar" ? "بنود تستحق المراجعة" : "Items to review"}</h2></div><span className="analysis-count">{analysis.findings.length} {analysis.language === "ar" ? "بنود" : "findings"}</span></div><p className="analysis-summary">{analysis.summary}</p><p className="research-verification-note">{analysis.language === "ar" ? "لم يُسترجع نص أي مادة قانونية إلى النظام؛ المراجع روابط بحثية فقط، ولم يتم التحقق من أي ادعاء قانوني أو انطباقه." : "No legal provision text was retrieved into the system. Citations are research links only; no legal claim or applicability has been verified."}</p>{analysis.findings.length ? <div className="analysis-findings">{analysis.findings.map((finding) => { const referenceResult = analysis.legalReferences.find((entry) => entry.findingId === finding.id); return <article className="analysis-finding" key={finding.id}><div className="finding-topline"><span className="finding-category">{finding.category}</span><span className="finding-priority priority-review">{analysis.language === "ar" ? "للمراجعة" : "Review"}</span></div><h3>{finding.title}</h3><p className="finding-match">{analysis.language === "ar" ? "العبارة المطابقة:" : "Matched wording:"} <q>{finding.matchedText}</q></p>{finding.pageNumber !== null && <p className="finding-source-page">{analysis.language === "ar" ? `الصفحة ${finding.pageNumber}` : `Source page ${finding.pageNumber}`}</p>}<blockquote>{finding.evidence || (analysis.language === "ar" ? "لم يتوفر اقتباس واضح." : "No clear evidence quote was available.")}</blockquote><p>{finding.explanation}</p><div className="finding-question"><strong>{analysis.language === "ar" ? "سؤال للمناقشة" : "Question to discuss"}</strong><p>{finding.question}</p></div><div className="legal-references"><strong>{analysis.language === "ar" ? "مراجع قانونية مرتبطة — للاستدلال البحثي فقط" : "Related legal references — research leads only"}</strong>{referenceResult?.references.length ? referenceResult.references.map((reference) => <div className="legal-reference" key={`${reference.url}-${reference.citation}`}><a href={reference.url} target="_blank" rel="noreferrer">{reference.title} · {reference.citation} <span aria-label="opens in new tab">↗</span></a><span>{analysis.language === "ar" ? "تاريخ السريان" : "Effective"}: {reference.effectiveFrom} · {reference.language} · {analysis.language === "ar" ? "تم التحقق من المصدر" : "Source checked"}: {reference.checkedOn}</span><details><summary>{analysis.language === "ar" ? "حالة المصدر وحدوده" : "Source status and limits"}</summary><p>{analysis.language === "ar" ? `${reference.sourceNoteAr} ${reference.versionDescriptionAr}. النطاق: ${reference.territorialScopeAr}. الجهة: ${reference.issuingAuthorityAr}. تاريخ التحقق من الحالة: ${reference.statusCheckedOn}.` : `${reference.sourceNote} ${reference.note} Version: ${reference.versionDescription}; territory: ${reference.territorialScope}; authority: ${reference.issuingAuthority}; status checked: ${reference.statusCheckedOn}.`}</p>{reference.statusSourceUrl && <a href={reference.statusSourceUrl} target="_blank" rel="noreferrer">{analysis.language === "ar" ? "مصدر حالة التشريع" : "Source for status metadata"}</a>}</details></div>) : <p className="no-legal-reference">{analysis.language === "ar" ? "لم يتم التحقق من مصدر محدد لهذا الموضوع في الاختصاص المختار ضمن السجل الحالي." : referenceResult?.unavailableReason}</p>}</div></article>; })}</div> : <p className="analysis-empty">{analysis.language === "ar" ? "لم تعثر قواعد الفحص على الأنماط المحددة. قد تظل هناك مسائل أخرى تستحق المراجعة." : "The screening rules did not find these selected patterns. Other issues may still need review."}</p>}<footer className="analysis-disclaimer">{analysis.disclaimer}</footer></section>
              <ObligationRegister obligations={analysis.obligations} language={analysis.language}/>
              <ContractChat extractedText={reviewText} language={analysis.language} jurisdiction={analysis.jurisdiction} contractFileName={extraction.fileName} signedIn={Boolean(currentUser)}/>
              {negotiationOpen && <section className="negotiation-workspace" dir={analysis.language === "ar" ? "rtl" : "ltr"} lang={analysis.language}><div className="step-label"><span>08</span> {analysis.language === "ar" ? "دعم التفاوض" : "NEGOTIATION SUPPORT"}</div><h2>{analysis.language === "ar" ? "صغ اقتراحك أنت" : "Prepare your own proposal"}</h2><p className="negotiation-safety-note">{analysis.language === "ar" ? "لا ينشئ النظام صياغة قانونية. استخدم حقولك لتوثيق هدفك ونصك المقترح، ثم راجعه مع محامٍ مؤهل قبل إرساله." : "The system does not draft legal wording. Use these fields to record your goal and proposed text, then ask a qualified lawyer to review it before sending."}</p><label>{analysis.language === "ar" ? "البند المرتبط" : "Related finding"}<select value={negotiationFinding?.id ?? ""} onChange={(event) => { setNegotiationFindingId(event.target.value); setNegotiationGoal(""); setNegotiationProposal(""); setNegotiationRationale(""); setNegotiationTradeoffs(""); setNegotiationQuestions(""); }}>{analysis.findings.map((finding) => <option key={finding.id} value={finding.id}>{finding.title}</option>)}</select></label><div className="negotiation-fields"><label>{analysis.language === "ar" ? "ما النتيجة التي تريدها؟" : "What outcome do you want?"}<textarea value={negotiationGoal} onChange={(event) => setNegotiationGoal(event.target.value)} rows={3} maxLength={2000}/></label><label>{analysis.language === "ar" ? "صياغتك المقترحة" : "Your proposed wording"}<textarea value={negotiationProposal} onChange={(event) => setNegotiationProposal(event.target.value)} rows={5} maxLength={6000}/></label><label>{analysis.language === "ar" ? "لماذا تقترح هذا التغيير؟" : "Why are you proposing this change?"}<textarea value={negotiationRationale} onChange={(event) => setNegotiationRationale(event.target.value)} rows={3} maxLength={2000}/></label><label>{analysis.language === "ar" ? "ما المقايضات أو الآثار التي تريد مناقشتها؟" : "What tradeoffs or effects do you want to discuss?"}<textarea value={negotiationTradeoffs} onChange={(event) => setNegotiationTradeoffs(event.target.value)} rows={3} maxLength={2000}/></label><label>{analysis.language === "ar" ? "أسئلة أو نقاط لم تُحسم" : "Questions or unresolved points"}<textarea value={negotiationQuestions} onChange={(event) => setNegotiationQuestions(event.target.value)} rows={3} maxLength={2000}/></label></div>{negotiationFinding && <div className="negotiation-comparison"><article><h3>{analysis.language === "ar" ? "النص المستخرج" : "Extracted wording"}</h3><blockquote>{negotiationFinding.evidence}</blockquote></article><article><h3>{analysis.language === "ar" ? "اقتراحك" : "Your proposal"}</h3><p>{negotiationProposal || (analysis.language === "ar" ? "اكتب صياغتك هنا؛ لن يملأ النظام هذا الحقل." : "Write your proposed wording here; the system will not fill this field.")}</p></article></div>}<button className="primary-button negotiation-download" disabled={!negotiationGoal.trim() || !negotiationProposal.trim()} onClick={downloadNegotiationBrief}>{analysis.language === "ar" ? "تنزيل مذكرة النقاش" : "Download discussion brief"}</button></section>}
              {(extraction.ocrUsed || extraction.truncated || extraction.ocrPageLimitReached) && <p className="report-disclaimer" dir={analysis.language === "ar" ? "rtl" : "ltr"}>{analysis.language === "ar" ? "قد يكون النص المستخرج ناقصاً أو متأثراً بأخطاء OCR. راجع المستند الأصلي، خصوصاً الأسماء والمبالغ والتواريخ والنفي." : "Extracted text may be incomplete or affected by OCR errors. Check the original document, especially names, amounts, dates, and negations."}</p>}
            </> : <p className="analysis-empty">No completed analysis is available. Return to the review and analyze a document first.</p>}          </> : extraction ? <>
            <button className="back-link" onClick={() => setExtraction(null)}><Icon name="back" size={17}/> Back to upload</button>
            <div className="report-title-row"><div><div className="eyebrow"><span className="eyebrow-line"/> DOCUMENT PROCESSING</div><h1>Text <em>extracted.</em></h1><p className="welcome-copy">Check that the text looks complete before using it elsewhere.</p></div><span className="extraction-complete"><Icon name="check" size={15}/> Extraction complete</span></div>
            <div className="processing-notice"><span className="processing-notice-icon"><Icon name="shield" size={17}/></span><div><strong>Processed in memory. This prototype does not save your document.</strong><p>The file was sent to this app server for text extraction. No legal analysis was performed, and no legal sources were checked.</p></div></div>
            <section className="report-meta-card extraction-meta"><div className="report-file-icon"><Icon name="file" size={19}/></div><div className="report-file-name"><strong>{extraction.fileName}</strong><span>{extraction.fileType} · {file ? `${(file.size / (1024 * 1024)).toFixed(2)} MB` : "processed in this session"}</span></div><div className="meta-divider"/><div className="report-law"><span>PAGE COUNT</span><strong>{extraction.pageCount ?? "Not available"}</strong></div><div className="report-date"><span>EXTRACTED TEXT</span><strong>{extraction.text.length.toLocaleString()} characters</strong></div></section>
            {extraction.needsOcr && <div className="ocr-notice"><Icon name="alert" size={17}/><span>{extraction.ocrUsed ? "No text was recognized. Try a different OCR language or a clearer scan." : "No text was found in this document."}</span></div>}
            {extraction.ocrUsed && <div className={`ocr-result ${extraction.ocrLowConfidence ? "ocr-result-low" : ""}`} role="status"><Icon name={extraction.ocrLowConfidence ? "alert" : "check"} size={17}/><div><strong>{extraction.ocrLowConfidence ? "Low OCR confidence — verify against the original" : "OCR was used for scanned pages"}</strong><p>Pages {extraction.ocrPages.join(", ")} · {extraction.ocrLanguage === "ara+eng" ? "Arabic + English" : extraction.ocrLanguage === "ara" ? "Arabic" : "English"}{extraction.ocrConfidence !== null ? ` · OCR confidence signal ${extraction.ocrConfidence}/100` : ""}. This signal is not an accuracy score. Verify names, amounts, dates, and negations against the original.</p></div></div>}
            {extraction.ocrReviewWarnings.map((warning) => <div className="ocr-notice" role="alert" key={warning.id}><Icon name="alert" size={17}/><div><strong>Check the repeated number on page {warning.pageNumber}</strong><p>{warning.message}</p><blockquote>{warning.evidence}</blockquote></div></div>)}
            {extraction.ocrUsed && <section className="source-review" aria-labelledby="source-review-title"><div className="source-review-copy"><strong id="source-review-title">Compare OCR text with the source</strong><p>OCR can misread important figures even when its confidence signal is high.</p></div>{originalUrl && <a className="source-open-link" href={originalUrl} target="_blank" rel="noreferrer">Open original {extraction.fileType} <span aria-hidden="true">↗</span></a>}<label className="source-check"><input type="checkbox" checked={ocrVerified} onChange={(event) => setOcrVerified(event.target.checked)}/><span>I checked names, amounts, dates, and negations against the original.</span></label>{ocrVerified && <span className="source-reviewed"><Icon name="check" size={14}/> Marked reviewed this session</span>}</section>}
            {extraction.ocrPageLimitReached && <div className="ocr-notice"><Icon name="alert" size={17}/><span>OCR is limited to 10 scanned pages per request. Some later scanned pages may be missing from this text.</span></div>}
            {extraction.pageProvenance?.length ? <details className="page-provenance"><summary>Show page-by-page extraction details</summary><ul>{extraction.pageProvenance.map((page) => <li key={page.pageNumber}>Page {page.pageNumber}: {page.source === "text-layer+ocr" ? "text layer + OCR" : page.source === "text-layer" ? "embedded text" : page.source === "ocr" ? "OCR" : "no text found"}{page.ocrConfidence !== null ? ` · OCR confidence signal ${page.ocrConfidence}/100` : ""}{page.ocrSkippedDueToPageLimit ? " · OCR skipped: 10-page limit reached" : ""}</li>)}</ul><p>These labels describe how text was extracted; they do not measure whether the extracted content is correct.</p></details> : null}
            {extraction.truncated && <div className="ocr-notice"><Icon name="alert" size={17}/><span>For safety, the text preview stops at 200,000 characters.</span></div>}
            <section className="extracted-text-card"><div className="extracted-text-heading"><div><div className="step-label"><span>01</span> EXTRACTED CONTENT</div><h2>Review and correct the text</h2></div><div className="report-actions"><button className="copy-button copy-full" disabled={!reviewText} onClick={() => void copyText("extracted-text", reviewText)}><Icon name="copy" size={14}/>{copied === "extracted-text" ? "Copied reviewed text" : "Copy reviewed text"}</button><button className="copy-button" disabled={reviewText === extraction.text} onClick={() => { setReviewText(extraction.text); setAnalysis(null); setAnalysisError(""); }}>Reset to extraction</button></div></div><p className="fact-limit-note">Edit OCR or extraction mistakes before analysis. Corrections are kept only in this browser session and are not written back to the source file.</p><textarea className="extracted-text" aria-label="Review and correct extracted contract text" value={reviewText} onChange={(event) => { setReviewText(event.target.value); setAnalysis(null); setAnalysisError(""); }} maxLength={200000} rows={18} spellCheck={false}/>{extraction.ocrReviewWarnings.map((warning) => <OcrCorrection key={warning.id} warning={warning} onApply={(pageNumber, context, from, to) => { const marker = `[Page ${pageNumber}]`; const start = reviewText.indexOf(marker); if (start < 0) return false; const endMatch = /\n\[Page \d+\]/u.exec(reviewText.slice(start + marker.length)); const end = endMatch ? start + marker.length + endMatch.index : reviewText.length; const pageText = reviewText.slice(start, end); const contextStart = pageText.indexOf(context); if (contextStart < 0) return false; const correctedContext = context.replaceAll(from, to); if (correctedContext === context) return false; setReviewText(reviewText.slice(0, start) + pageText.slice(0, contextStart) + correctedContext + pageText.slice(contextStart + context.length) + reviewText.slice(end)); setAnalysis(null); setAnalysisError(""); return true; }}/>) }{reviewText !== extraction.text && <p className="fact-correction-value" role="status">Reviewed text differs from the original extraction. Analysis and chat will use your reviewed text.</p>}<details className="page-provenance"><summary>View original machine extraction</summary><pre className="original-extracted-text">{extraction.text || "No machine-readable text was found in this file."}</pre></details></section>
            <ContractComparison currentText={reviewText} currentFileName={extraction.fileName} ocrLanguage={ocrLanguage} language={effectiveResponseLanguage === "Arabic" ? "ar" : "en"}/>
            <PersonalPlaybook text={reviewText} language={effectiveResponseLanguage === "Arabic" ? "ar" : "en"}/>
            <div className="extraction-next"><div><strong>Initial clause screening</strong><p>Flags selected payment, termination, ownership, liability, renewal, and dispute wording. It does not verify current law or replace a lawyer’s review.</p><p className="language-detection">Detected document language: <strong>{detectedLanguage}</strong> · Analysis response: <strong>{effectiveResponseLanguage}</strong></p></div><label className="response-language-field">ANALYSIS LANGUAGE<select value={responseLanguage} onChange={(event) => setResponseLanguage(event.target.value as "auto" | "ar" | "en")}><option value="auto">Match document automatically</option><option value="ar">Arabic</option><option value="en">English</option></select></label><button className="primary-button analysis-button" disabled={!reviewText.trim() || reviewText.length > 80000 || isAnalyzing} onClick={() => void analyzeExtractedContract()}>{isAnalyzing ? "Reviewing clauses…" : "Analyze reviewed text"} {!isAnalyzing && <Icon name="arrow" size={15}/>}</button></div>
            {!analysis && <ContractChat extractedText={reviewText} language={detectAnalysisLanguage(reviewText)} jurisdiction={jurisdiction} contractFileName={extraction.fileName} signedIn={Boolean(currentUser)}/>}
            {analysis && <ContractChat extractedText={reviewText} language={analysis.language} jurisdiction={analysis.jurisdiction} contractFileName={extraction.fileName} signedIn={Boolean(currentUser)}/>}
            {analysis && <div className="report-download-row"><button className="secondary-button" onClick={() => setShowReport(true)}>{analysis.language === "ar" ? "عرض التقرير" : "View report"}</button></div>}
            {reviewText.length > 80000 && <div className="ocr-notice"><Icon name="alert" size={17}/><span>Initial analysis is limited to 80,000 characters. Shorten the document by analyzing sections separately.</span></div>}
            {analysisError && <div className="ocr-notice" role="alert"><Icon name="alert" size={17}/><span>{analysisError}</span></div>}
            {analysis && <section className="analysis-results" dir={analysis.language === "ar" ? "rtl" : "ltr"} lang={analysis.language}>{extraction.ocrReviewWarnings.map((warning) => <div className="ocr-notice" role="alert" key={warning.id}><Icon name="alert" size={17}/><div><strong>{analysis.language === "ar" ? `تحقق من الرقم المتكرر في الصفحة ${warning.pageNumber}` : `Check the repeated number on page ${warning.pageNumber}`}</strong><p>{warning.message}</p><blockquote>{warning.evidence}</blockquote></div></div>)}{analysis.contractFacts.length ? <section className="contract-facts-card"><div className="step-label"><span>02</span> {analysis.language === "ar" ? "قيم مستخرجة" : "EXTRACTED VALUES"}</div><h2>{analysis.language === "ar" ? "تحقق من المبالغ والتواريخ والمهل" : "Check amounts, dates, and payment periods"}</h2><ul>{analysis.contractFacts.map((fact) => <li key={fact.id}><div><strong>{fact.label}: {fact.value}</strong>{fact.pageNumber !== null && <span className="fact-source-page">{analysis.language === "ar" ? `الصفحة ${fact.pageNumber}` : `Page ${fact.pageNumber}`}</span>}</div><p>{analysis.language === "ar" ? "النص المستخرج من المصدر:" : "Original extracted evidence:"} {fact.evidence}</p><label className="fact-correction-label">{analysis.language === "ar" ? "تصحيحك (اختياري)" : "Your correction (optional)"}<input type="text" value={factCorrections[fact.id] ?? ""} onChange={(event) => setFactCorrections((current) => ({ ...current, [fact.id]: event.target.value }))} maxLength={300} placeholder={fact.value}/></label>{factCorrections[fact.id]?.trim() && <p className="fact-correction-value">{analysis.language === "ar" ? "التصحيح الذي أدخلته:" : "Your entered correction:"} {factCorrections[fact.id].trim()}</p>}</li>)}</ul><p className="fact-limit-note">{analysis.language === "ar" ? "هذه قيم مرشحة مستخرجة من النص وليست تأكيداً لمعناها أو انطباقها. راجع المستند الأصلي." : "These are candidate values found in the text, not confirmation of their meaning or applicability. Check the original document."}</p></section> : null}
            <section className="contract-facts-card"><div className="step-label"><span>04</span> {analysis.language === "ar" ? "هيكل العقد" : "CONTRACT OUTLINE"}</div><h2>{analysis.language === "ar" ? "عناوين الأقسام المكتشفة" : "Detected section headings"}</h2><ul>{analysis.sections.map((section) => <li key={section.id}><div><strong>{section.title}</strong>{section.pageNumber !== null && <span className="fact-source-page">{analysis.language === "ar" ? `الصفحة ${section.pageNumber}` : `Page ${section.pageNumber}`}</span>}</div><p>{section.evidence}</p><span className="fact-source-page">{analysis.language === "ar" ? "موضع النص" : "Text offsets"}: {section.startOffset}–{section.endOffset}</span></li>)}</ul><p className="fact-limit-note">{analysis.language === "ar" ? "العناوين مستخرجة من تنسيق النص فقط؛ قد لا تكون كاملة أو صحيحة. راجع المستند الأصلي." : "Headings are detected from text formatting only; they may be incomplete or incorrect. Check the original document."}</p></section><section className="contract-facts-card"><div className="step-label"><span>05</span> {analysis.language === "ar" ? "الأطراف المرشحة" : "PARTY CANDIDATES"}</div><h2>{analysis.language === "ar" ? "أسماء واردة بجوار تسميات الأطراف" : "Names stated beside party labels"}</h2><ul>{analysis.parties.map((party) => <li key={party.id}><div><strong>{party.roleLabel}: {party.value}</strong>{party.pageNumber !== null && <span className="fact-source-page">{analysis.language === "ar" ? `الصفحة ${party.pageNumber}` : `Page ${party.pageNumber}`}</span>}</div><p>{party.evidence}</p><span className="fact-source-page">{analysis.language === "ar" ? "موضع النص" : "Text offsets"}: {party.startOffset}–{party.endOffset}</span></li>)}</ul><p className="fact-limit-note">{analysis.language === "ar" ? "هذه أسماء مرشحة واردة بالنص وليست تحققاً من الهوية أو الصفة القانونية. راجع المستند الأصلي." : "These are candidate names stated in the text, not verification of identity or legal capacity. Check the original document."}</p></section>{analysis.jurisdictionTerms.length > 0 && <section className="contract-facts-card"><div className="step-label"><span>06</span> LAW AND FORUM WORDING</div><h2>Terms stated in the document</h2>{analysis.jurisdictionTerms.some((term) => term.possibleConflict) && <div className="ocr-notice" role="alert">{analysis.language === "ar" ? "توجد صياغات مختلفة للقانون الحاكم أو المحكمة. راجع كل موضع في سياقه؛ هذا تنبيه نصي وليس تحديداً لتعارض قانوني." : "The document contains differing governing-law or forum wording. Review each cited passage in context; this is not a legal conflict determination."}</div>}<ul>{analysis.jurisdictionTerms.map((term) => <li key={term.id}><div><strong>{term.type}: {term.value}</strong>{term.pageNumber !== null && <span className="fact-source-page">Page {term.pageNumber}</span>}</div><p>{term.evidence}</p><span className="fact-source-page">Text offsets: {term.startOffset}–{term.endOffset}</span></li>)}</ul><p className="fact-limit-note">Candidate wording only. It does not establish applicable law or a valid forum. Check the original and consult qualified counsel.</p></section>}<div className="analysis-results-heading"><div><div className="step-label"><span>02</span> {analysis.language === "ar" ? "فحص أولي" : "INITIAL SCREENING"}</div><h2>{analysis.language === "ar" ? "نتائج مراجعة أولية" : "Initial review findings"}</h2></div><span className="analysis-count">{analysis.findings.length} {analysis.language === "ar" ? "بنود" : "findings"}</span></div><p className="analysis-summary">{analysis.summary}</p><p className="research-verification-note">{analysis.language === "ar" ? "لم يُسترجع نص أي مادة قانونية إلى النظام؛ المراجع روابط بحثية فقط، ولم يتم التحقق من أي ادعاء قانوني أو انطباقه." : "No legal provision text was retrieved into the system. Citations are research links only; no legal claim or applicability has been verified."}</p>{analysis.findings.length ? <div className="analysis-findings">{analysis.findings.map((finding) => { const referenceResult = analysis.legalReferences.find((entry) => entry.findingId === finding.id); return <article className="analysis-finding" key={finding.id}><div className="finding-topline"><span className="finding-category">{finding.category}</span><span className={`finding-priority priority-${finding.priority.toLowerCase()}`}>{analysis.language === "ar" ? "للمراجعة" : finding.priority}</span></div><h3>{finding.title}</h3><p className="finding-match">{analysis.language === "ar" ? "العبارة المطابقة:" : "Matched wording:"} <q>{finding.matchedText}</q></p>{finding.pageNumber !== null && <p className="finding-source-page">{analysis.language === "ar" ? `الصفحة ${finding.pageNumber}` : `Source page ${finding.pageNumber}`}</p>}<blockquote>{finding.evidence || (analysis.language === "ar" ? "لم يتوفر اقتباس واضح." : "No clear evidence quote was available.")}</blockquote><p>{finding.explanation}</p><div className="finding-question"><strong>{analysis.language === "ar" ? "سؤال للمناقشة" : "Question to discuss"}</strong><p>{finding.question}</p></div><div className="legal-references"><strong>{analysis.language === "ar" ? "مراجع قانونية مرتبطة — للاستدلال البحثي فقط" : "Related legal references — research leads only"}</strong>{referenceResult?.references.length ? referenceResult.references.map((reference) => <div className="legal-reference" key={`${reference.url}-${reference.citation}`}><a href={reference.url} target="_blank" rel="noreferrer">{reference.title} · {reference.citation} <span aria-label="opens in new tab">↗</span></a><span>{analysis.language === "ar" ? "تاريخ السريان" : "Effective"}: {reference.effectiveFrom} · {reference.language} · {analysis.language === "ar" ? "تم التحقق من المصدر" : "Source checked"}: {reference.checkedOn}</span><details><summary>{analysis.language === "ar" ? "حالة المصدر وحدوده" : "Source status and limits"}</summary><p>{analysis.language === "ar" ? `${reference.sourceNoteAr} ${reference.versionDescriptionAr}. النطاق: ${reference.territorialScopeAr}. الجهة: ${reference.issuingAuthorityAr}. تاريخ التحقق من الحالة: ${reference.statusCheckedOn}.` : `${reference.sourceNote} ${reference.note} Version: ${reference.versionDescription}; territory: ${reference.territorialScope}; authority: ${reference.issuingAuthority}; status checked: ${reference.statusCheckedOn}.`}</p>{reference.statusSourceUrl && <a href={reference.statusSourceUrl} target="_blank" rel="noreferrer">{analysis.language === "ar" ? "مصدر حالة التشريع" : "Source for status metadata"}</a>}</details></div>) : <p className="no-legal-reference">{analysis.language === "ar" ? referenceResult?.unavailableReason === "Select the contract jurisdiction to see any connected legal references." ? "اختر الاختصاص القضائي لعرض المراجع القانونية المتاحة." : "لا يوجد مصدر قانوني موثق ومرتبط بهذا الموضوع والاختصاص في هذه النسخة." : referenceResult?.unavailableReason}</p>}</div></article>; })}</div> : <p className="analysis-empty">{analysis.language === "ar" ? "لم تعثر قواعد الفحص على الأنماط المحددة. قد تظل هناك مسائل أخرى تستحق المراجعة." : "The screening rules did not find these selected patterns. Other issues may still need review."}</p>}<footer className="analysis-disclaimer">{analysis.disclaimer}</footer></section>}
            <footer className="report-disclaimer">Text extraction can miss tables, layout, or text in scanned images. Review the original document before relying on this output.</footer>
          </> : null}
          <footer className="page-footer" id="help"><span>© 2026 LegalMind</span><span>Designed for clarity. Built with care.</span><a href="#help">Need a hand? <span>↗</span></a></footer>
        </div>
      </section>
    </main>
  );
}
