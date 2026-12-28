"use client";

import { useMemo, useState } from "react";
import { compareContractVersions, type ContractChange } from "@/lib/contract-comparison";

export function ContractComparison({ currentText, currentFileName, ocrLanguage, language }: {
  currentText: string;
  currentFileName: string;
  ocrLanguage: "ara" | "eng" | "ara+eng";
  language: "ar" | "en";
}) {
  const ar = language === "ar";
  const [file, setFile] = useState<File | null>(null);
  const [revisedText, setRevisedText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const comparison = useMemo(() => {
    if (!revisedText) return { changes: [] as ContractChange[], error: "" };
    try { return { changes: compareContractVersions(currentText, revisedText), error: "" }; }
    catch (caught) { return { changes: [] as ContractChange[], error: caught instanceof Error ? caught.message : "Comparison failed." }; }
  }, [currentText, revisedText]);
  const { changes } = comparison;
  const countLines = (kind: ContractChange["kind"]) => changes.filter((change) => change.kind === kind)
    .reduce((count, change) => count + change.text.split("\n").length, 0);
  const added = countLines("added");
  const removed = countLines("removed");
  const unchanged = countLines("same");

  async function extractAndCompare() {
    if (!file || busy) return;
    setBusy(true); setError(""); setRevisedText("");
    const body = new FormData(); body.set("file", file); body.set("ocrLanguage", ocrLanguage);
    try {
      const response = await fetch("/api/extract", { method: "POST", body });
      const result = await response.json();
      if (!response.ok || typeof result.text !== "string") throw new Error(result.error?.message ?? (ar ? "تعذرت قراءة النسخة الجديدة." : "Could not extract the new version."));
      if (!result.text.trim()) throw new Error(ar ? "لم يتم العثور على نص قابل للمقارنة في النسخة الجديدة." : "No comparable text was found in the revised version.");
      compareContractVersions(currentText, result.text);
      setRevisedText(result.text); setExpanded(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? "تعذرت مقارنة النسختين." : "Could not compare the versions.");
    } finally { setBusy(false); }
  }

  function exportComparison() {
    const lines = [
      ar ? "# مقارنة نسخ العقد" : "# Contract version comparison",
      "",
      `${ar ? "النسخة الحالية" : "Current version"}: ${currentFileName}`,
      `${ar ? "النسخة الجديدة" : "Revised version"}: ${file?.name ?? ""}`,
      "",
      `${ar ? "الأسطر المضافة" : "Added lines"}: ${added} · ${ar ? "الأسطر المحذوفة" : "Removed lines"}: ${removed} · ${ar ? "الأسطر المتطابقة" : "Unchanged lines"}: ${unchanged}`,
      ...changes.map((change) => `\n${change.kind === "added" ? "++" : change.kind === "removed" ? "--" : "  "} ${change.text}`),
      "",
      ar ? "هذه مقارنة نصية وقد لا تكتشف تغير المعنى. راجع المصدرين واطلب تقييماً قانونياً مختصاً للأثر." : "This text comparison may miss changes in meaning. Check both source files and have a qualified reviewer assess legal effect.",
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "legalmind-contract-comparison.md"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <details className="contract-comparison" dir={ar ? "rtl" : "ltr"} open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}>
    <summary>{ar ? "مقارنة نسخة أخرى من العقد" : "Compare another contract version"}</summary>
    <p>{ar ? "اختر نسخة PDF أو DOCX جديدة لعرض الأسطر المضافة والمحذوفة والمتطابقة. تتم المقارنة في هذه الجلسة فقط." : "Choose a revised PDF or DOCX to see added, removed, and unchanged lines. The comparison stays in this session."}</p>
    <label className="comparison-file-label">{ar ? "النسخة الجديدة" : "Revised version"}<input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setRevisedText(""); setError(""); }} /></label>
    <button className="secondary-button" type="button" disabled={!file || busy} onClick={() => void extractAndCompare()}>{busy ? ar ? "جارٍ استخراج النسخة…" : "Extracting version…" : ar ? "استخراج ومقارنة" : "Extract and compare"}</button>
    {(error || comparison.error) && <p className="chat-error" role="alert">{error || comparison.error}</p>}
    {revisedText && !comparison.error && <>
      <div className="comparison-summary"><span>{ar ? `مضاف: ${added}` : `Added: ${added}`}</span><span>{ar ? `محذوف: ${removed}` : `Removed: ${removed}`}</span><span>{ar ? `دون تغيير: ${unchanged}` : `Unchanged: ${unchanged}`}</span></div>
      <div className="comparison-diff" aria-label={ar ? "فروق نصية بين النسختين" : "Text differences between versions"}>
        {changes.map((change, index) => <p key={index} className={`comparison-${change.kind}`}><span aria-hidden="true">{change.kind === "added" ? "+" : change.kind === "removed" ? "−" : "="}</span>{change.text}</p>)}
      </div>
      <p className="fact-limit-note">{ar ? "هذه مقارنة نصية وليست تفسيراً للمعنى أو للأثر القانوني. راجع المستندين الأصليين." : "This is a text comparison, not an interpretation of meaning or legal effect. Check both original documents."}</p>
      <button className="secondary-button" type="button" onClick={exportComparison}>{ar ? "تنزيل المقارنة" : "Download comparison"}</button>
    </>}
  </details>;
}
