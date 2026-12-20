"use client";

import { useMemo, useState } from "react";
import {
  CONTRACT_TYPES,
  ContractFormData,
  ContractTypeId,
  createInitialContractForm,
  generateContractDocument,
} from "@/lib/contract-generator";
import { openContractPdfPrint } from "@/lib/pdf-export";

type Props = {
  signedIn: boolean;
  initialContract?: {
    id: string;
    formData: ContractFormData;
  } | null;
  onSaved?: (contractId: string) => void;
  onReportLogged?: () => void;
  onRequireSignIn?: () => void;
};

type StepKey = "basics" | "parties" | "commercial" | "protection" | "preview";

export function ContractCreator({ signedIn, initialContract, onSaved, onReportLogged, onRequireSignIn }: Props) {
  const [form, setForm] = useState<ContractFormData>(() => initialContract?.formData ?? createInitialContractForm("freelance", "en"));
  const [editingId, setEditingId] = useState<string | null>(initialContract?.id ?? null);
  const [step, setStep] = useState<StepKey>("basics");
  const [storageConsent, setStorageConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [pdfNotice, setPdfNotice] = useState("");

  const isAr = form.language === "ar";
  const generated = useMemo(() => generateContractDocument(form), [form]);

  function updateField<K extends keyof ContractFormData>(key: K, value: ContractFormData[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setSaveMessage("");
    setSaveError("");
  }

  function changeType(nextType: ContractTypeId) {
    const meta = CONTRACT_TYPES.find((item) => item.id === nextType) ?? CONTRACT_TYPES[0];
    setForm((current) => ({
      ...current,
      contractType: nextType,
      title: current.language === "ar" ? meta.defaultTitleAr : meta.defaultTitleEn,
      partyOneRole: current.language === "ar" ? meta.partyOneAr : meta.partyOneEn,
      partyTwoRole: current.language === "ar" ? meta.partyTwoAr : meta.partyTwoEn,
      intellectualProperty: meta.defaultIp,
    }));
  }

  function changeLanguage(nextLanguage: "en" | "ar") {
    const meta = CONTRACT_TYPES.find((item) => item.id === form.contractType) ?? CONTRACT_TYPES[0];
    setForm((current) => ({
      ...current,
      language: nextLanguage,
      title: current.title === meta.defaultTitleEn || current.title === meta.defaultTitleAr
        ? (nextLanguage === "ar" ? meta.defaultTitleAr : meta.defaultTitleEn)
        : current.title,
      partyOneRole: current.partyOneRole === meta.partyOneEn || current.partyOneRole === meta.partyOneAr
        ? (nextLanguage === "ar" ? meta.partyOneAr : meta.partyOneEn)
        : current.partyOneRole,
      partyTwoRole: current.partyTwoRole === meta.partyTwoEn || current.partyTwoRole === meta.partyTwoAr
        ? (nextLanguage === "ar" ? meta.partyTwoAr : meta.partyTwoEn)
        : current.partyTwoRole,
    }));
  }

  async function logDraftReport(fileName: string) {
    if (!signedIn) return;
    try {
      await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contractId: editingId,
          reportType: "draft",
          fileName,
          jurisdiction: generated.jurisdiction,
          language: generated.language,
          summary: `${generated.contractTypeLabel} · ${generated.missingItems.length ? `${generated.missingItems.length} missing item(s)` : "Ready for counsel review"}`,
          payload: {
            contract: generated,
            partyOneLabel: `${form.partyOneRole}: ${form.partyOneName || (isAr ? "[غير محدد]" : "[Not set]")}`,
            partyTwoLabel: `${form.partyTwoRole}: ${form.partyTwoName || (isAr ? "[غير محدد]" : "[Not set]")}`,
          },
        }),
      });
      onReportLogged?.();
    } catch {
      // Non-blocking history log
    }
  }

  function downloadPdf() {
    setPdfNotice("");
    const opened = openContractPdfPrint(
      generated,
      `${form.partyOneRole}: ${form.partyOneName || (isAr ? "[الطرف الأول]" : "[Party One]")}`,
      `${form.partyTwoRole}: ${form.partyTwoName || (isAr ? "[الطرف الثاني]" : "[Party Two]")}`,
    );
    if (!opened) {
      setPdfNotice(isAr ? "المتصفح منع نافذة الطباعة. اسمح بالنوافذ المنبثقة ثم حاول مرة أخرى." : "Your browser blocked the print preview window. Allow pop-ups for this site and try again.");
      return;
    }
    void logDraftReport(`${generated.title}.pdf`);
  }

  function downloadMarkdown() {
    const safeName = (generated.title || "contract-draft").replace(/[^\p{L}\p{N}-]+/gu, "-").replace(/^-|-$/gu, "").slice(0, 80) || "contract-draft";
    const blob = new Blob([generated.plainText], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeName}.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    void logDraftReport(`${safeName}.md`);
  }

  async function saveToAccount() {
    setSaveError("");
    setSaveMessage("");
    if (!signedIn) {
      onRequireSignIn?.();
      setSaveError(isAr ? "سجّل الدخول أولاً لحفظ العقد في حسابك." : "Sign in to save this contract to your account.");
      return;
    }
    if (!storageConsent) {
      setSaveError(isAr ? "يرجى تأكيد موافقتك على تخزين هذا العقد في قاعدة البيانات." : "Confirm your consent to store this contract in the database.");
      return;
    }
    setSaving(true);
    try {
      const endpoint = editingId ? `/api/contracts/${editingId}` : "/api/contracts";
      const method = editingId ? "PATCH" : "POST";
      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: generated.title,
          contractType: form.contractType,
          jurisdiction: form.jurisdiction,
          language: form.language,
          status: generated.missingItems.length ? "needs-review" : "draft",
          formData: form,
          generatedText: generated.plainText,
          missingItems: generated.missingItems,
          sourceCitations: generated.citations,
          storageConsent: true,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not save contract.");
      const savedId = result.contract?.id as string | undefined;
      if (savedId) {
        setEditingId(savedId);
        onSaved?.(savedId);
      }
      setSaveMessage(isAr ? "تم حفظ العقد في حسابك بنجاح." : "Contract saved to your account.");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save contract.");
    } finally {
      setSaving(false);
    }
  }

  const steps: Array<{ key: StepKey; label: string }> = [
    { key: "basics", label: isAr ? "1. الأساسيات" : "1. Basics" },
    { key: "parties", label: isAr ? "2. الأطراف" : "2. Parties" },
    { key: "commercial", label: isAr ? "3. الدفع والمهام" : "3. Terms" },
    { key: "protection", label: isAr ? "4. الحماية والنزاعات" : "4. Protections" },
    { key: "preview", label: isAr ? "5. المعاينة والتنزيل" : "5. Preview & PDF" },
  ];

  const stepIndex = steps.findIndex((item) => item.key === step);

  return (
    <div className="creator-shell" dir={isAr ? "rtl" : "ltr"} lang={form.language}>
      <div className="creator-steps" role="tablist" aria-label={isAr ? "خطوات إنشاء العقد" : "Contract creation steps"}>
        {steps.map((item) => (
          <button
            key={item.key}
            role="tab"
            type="button"
            aria-selected={step === item.key}
            className={`creator-step-tab ${step === item.key ? "active" : ""}`}
            onClick={() => setStep(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="creator-grid">
        <section className="contract-facts-card creator-form-card">
          {step === "basics" && (
            <div className="creator-fields">
              <div className="step-label"><span>01</span> {isAr ? "نوع العقد والاختصاص" : "CONTRACT TYPE & JURISDICTION"}</div>
              <h2>{isAr ? "اختر نوع العقد والدولة" : "Choose contract type and jurisdiction"}</h2>
              <label>{isAr ? "لغة العقد" : "Contract language"}
                <select value={form.language} onChange={(e) => changeLanguage(e.target.value as "en" | "ar")}>
                  <option value="en">English</option>
                  <option value="ar">العربية (Arabic)</option>
                </select>
              </label>
              <label>{isAr ? "نوع العقد" : "Contract type"}
                <select value={form.contractType} onChange={(e) => changeType(e.target.value as ContractTypeId)}>
                  {CONTRACT_TYPES.map((type) => (
                    <option key={type.id} value={type.id}>{isAr ? type.labelAr : type.labelEn}</option>
                  ))}
                </select>
              </label>
              <label>{isAr ? "عنوان العقد" : "Contract title"}
                <input value={form.title} maxLength={140} onChange={(e) => updateField("title", e.target.value)} />
              </label>
              <label>{isAr ? "الدولة / الاختصاص القانوني" : "Country / jurisdiction"}
                <select value={form.jurisdiction} onChange={(e) => updateField("jurisdiction", e.target.value as ContractFormData["jurisdiction"])}>
                  <option value="Egypt">{isAr ? "مصر (Egypt)" : "Egypt"}</option>
                  <option value="United Arab Emirates">{isAr ? "الإمارات العربية المتحدة (UAE)" : "United Arab Emirates"}</option>
                  <option value="I’m not sure">{isAr ? "غير محدد بعد" : "I’m not sure"}</option>
                </select>
              </label>
              <label>{isAr ? "المدينة أو المنطقة الحرة (اختياري)" : "City / Emirate / Free zone (optional)"}
                <input value={form.cityOrRegion} maxLength={120} placeholder={isAr ? "مثال: القاهرة أو دبي / DIFC" : "e.g., Cairo, Dubai, ADGM, DIFC"} onChange={(e) => updateField("cityOrRegion", e.target.value)} />
              </label>
            </div>
          )}

          {step === "parties" && (
            <div className="creator-fields">
              <div className="step-label"><span>02</span> {isAr ? "أطراف العقد والتواريخ" : "PARTIES & DATES"}</div>
              <h2>{isAr ? "بيانات الأطراف والمدة" : "Parties and duration"}</h2>
              <div className="two-col">
                <label>{isAr ? "صفة الطرف الأول" : "Party 1 role"}
                  <input value={form.partyOneRole} maxLength={80} onChange={(e) => updateField("partyOneRole", e.target.value)} />
                </label>
                <label>{isAr ? "اسم الطرف الأول القانوني" : "Party 1 legal name"}
                  <input value={form.partyOneName} maxLength={140} placeholder={isAr ? "الاسم الكامل أو اسم الشركة" : "Full legal or company name"} onChange={(e) => updateField("partyOneName", e.target.value)} />
                </label>
              </div>
              <label>{isAr ? "بيانات الطرف الأول (العنوان / السجل / البريد)" : "Party 1 details (address, ID/CR, email)"}
                <textarea rows={2} value={form.partyOneDetails} maxLength={600} onChange={(e) => updateField("partyOneDetails", e.target.value)} />
              </label>
              <div className="two-col">
                <label>{isAr ? "صفة الطرف الثاني" : "Party 2 role"}
                  <input value={form.partyTwoRole} maxLength={80} onChange={(e) => updateField("partyTwoRole", e.target.value)} />
                </label>
                <label>{isAr ? "اسم الطرف الثاني القانوني" : "Party 2 legal name"}
                  <input value={form.partyTwoName} maxLength={140} placeholder={isAr ? "الاسم الكامل أو اسم الشركة" : "Full legal or company name"} onChange={(e) => updateField("partyTwoName", e.target.value)} />
                </label>
              </div>
              <label>{isAr ? "بيانات الطرف الثاني (العنوان / السجل / البريد)" : "Party 2 details (address, ID/CR, email)"}
                <textarea rows={2} value={form.partyTwoDetails} maxLength={600} onChange={(e) => updateField("partyTwoDetails", e.target.value)} />
              </label>
              <div className="three-col">
                <label>{isAr ? "تاريخ البدء" : "Start / effective date"}
                  <input type="date" value={form.effectiveDate} onChange={(e) => updateField("effectiveDate", e.target.value)} />
                </label>
                <label>{isAr ? "تاريخ الانتهاء (اختياري)" : "End date (optional)"}
                  <input type="date" value={form.endDate} onChange={(e) => updateField("endDate", e.target.value)} />
                </label>
                <label>{isAr ? "المدة" : "Duration"}
                  <input value={form.duration} maxLength={80} placeholder={isAr ? "مثال: 6 أشهر" : "e.g., 6 months"} onChange={(e) => updateField("duration", e.target.value)} />
                </label>
              </div>
            </div>
          )}

          {step === "commercial" && (
            <div className="creator-fields">
              <div className="step-label"><span>03</span> {isAr ? "الدفع والمسؤوليات" : "PAYMENT & RESPONSIBILITIES"}</div>
              <h2>{isAr ? "الشروط المالية ونطاق العمل" : "Commercial terms and scope"}</h2>
              <label>{isAr ? "موضوع العقد / المخرجات أو الأصل" : "Deliverables, services, or asset description"}
                <textarea rows={3} value={form.deliverablesOrAsset} maxLength={2000} placeholder={isAr ? "صف الخدمة أو المشروع أو العقار أو البضاعة محل العقد." : "Describe the work, deliverables, property, or goods covered by the agreement."} onChange={(e) => updateField("deliverablesOrAsset", e.target.value)} />
              </label>
              <label>{isAr ? "المسؤوليات والالتزامات" : "Responsibilities of each party"}
                <textarea rows={4} value={form.responsibilities} maxLength={4000} placeholder={isAr ? "حدد التزامات الطرف الأول والثاني، مواعيد التسليم، ومعايير القبول." : "Outline duties, milestones, review windows, and acceptance criteria."} onChange={(e) => updateField("responsibilities", e.target.value)} />
              </label>
              {form.contractType !== "nda" && (
                <>
                  <div className="two-col">
                    <label>{isAr ? "القيمة / السعر" : "Payment amount"}
                      <input value={form.paymentAmount} maxLength={80} placeholder={isAr ? "مثال: 15,000" : "e.g., 5,000"} onChange={(e) => updateField("paymentAmount", e.target.value)} />
                    </label>
                    <label>{isAr ? "العملة" : "Currency"}
                      <select value={form.currency} onChange={(e) => updateField("currency", e.target.value)}>
                        <option value="USD">USD</option>
                        <option value="EGP">EGP</option>
                        <option value="AED">AED</option>
                        <option value="EUR">EUR</option>
                        <option value="GBP">GBP</option>
                        <option value="SAR">SAR</option>
                      </select>
                    </label>
                  </div>
                  <label>{isAr ? "جدول وطريقة الدفع" : "Payment schedule and method"}
                    <textarea rows={2} value={form.paymentSchedule} maxLength={1200} placeholder={isAr ? "مثال: 50% مقدم، 50% خلال 14 يوماً من التسليم عبر تحويل بنكي." : "e.g., 50% upfront, 50% within 14 days of delivery by bank transfer."} onChange={(e) => updateField("paymentSchedule", e.target.value)} />
                  </label>
                  <label>{isAr ? "أحكام التأخير أو الضرائب (اختياري)" : "Late-payment & tax notes (optional)"}
                    <input value={form.latePaymentTerms} maxLength={400} onChange={(e) => updateField("latePaymentTerms", e.target.value)} />
                  </label>
                </>
              )}
            </div>
          )}

          {step === "protection" && (
            <div className="creator-fields">
              <div className="step-label"><span>04</span> {isAr ? "السرية والملكية الفكرية والإنهاء" : "CONFIDENTIALITY, IP & DISPUTES"}</div>
              <h2>{isAr ? "بنود الحماية وحل النزاعات" : "Protection and dispute resolution"}</h2>
              <label className="remember-choice">
                <input type="checkbox" checked={form.confidentiality} onChange={(e) => updateField("confidentiality", e.target.checked)} />
                <span>{isAr ? "تضمين بند سرية المعلومات (Confidentiality)" : "Include confidentiality / non-disclosure clause"}</span>
              </label>
              {form.confidentiality && (
                <div className="two-col">
                  <label>{isAr ? "مدة السرية بعد انتهاء العقد" : "Confidentiality survival period"}
                    <input value={form.confidentialityDuration} maxLength={80} onChange={(e) => updateField("confidentialityDuration", e.target.value)} />
                  </label>
                  <label>{isAr ? "تفاصيل إضافية للسرية (اختياري)" : "Additional confidentiality notes"}
                    <input value={form.confidentialityDetails} maxLength={500} onChange={(e) => updateField("confidentialityDetails", e.target.value)} />
                  </label>
                </div>
              )}
              <label>{isAr ? "الملكية الفكرية" : "Intellectual property ownership"}
                <select value={form.intellectualProperty} onChange={(e) => updateField("intellectualProperty", e.target.value as ContractFormData["intellectualProperty"])}>
                  <option value="client-owns">{isAr ? "تنتقل للعميل / صاحب العمل بعد السداد" : "Assigned to Client / Employer upon full payment"}</option>
                  <option value="provider-owns">{isAr ? "تبقى لدى مقدم الخدمة مع ترخيص محدود" : "Retained by Provider with limited license"}</option>
                  <option value="shared">{isAr ? "ملكية مشتركة" : "Shared / co-owned"}</option>
                  <option value="license-only">{isAr ? "ترخيص استخدام فقط" : "License only (no transfer)"}</option>
                  <option value="not-applicable">{isAr ? "غير منطبق" : "Not applicable"}</option>
                </select>
              </label>
              <label>{isAr ? "مدة الإخطار قبل الإنهاء" : "Termination notice period"}
                <input value={form.terminationNotice} maxLength={80} placeholder={isAr ? "مثال: 14 يوماً" : "e.g., 14 days"} onChange={(e) => updateField("terminationNotice", e.target.value)} />
              </label>
              <label>{isAr ? "شروط الإنهاء التفصيلية (اختياري)" : "Termination conditions (optional)"}
                <textarea rows={2} value={form.terminationTerms} maxLength={1000} onChange={(e) => updateField("terminationTerms", e.target.value)} />
              </label>
              <div className="two-col">
                <label>{isAr ? "طريقة تسوية النزاعات" : "Dispute resolution method"}
                  <select value={form.disputeMethod} onChange={(e) => updateField("disputeMethod", e.target.value as ContractFormData["disputeMethod"])}>
                    <option value="mediation-then-courts">{isAr ? "وساطة ودية ثم المحاكم" : "Negotiation/mediation, then courts"}</option>
                    <option value="courts">{isAr ? "المحاكم المختصة مباشرة" : "Competent courts directly"}</option>
                    <option value="arbitration">{isAr ? "التحكيم" : "Arbitration"}</option>
                  </select>
                </label>
                <label>{isAr ? "المحكمة المختصة أو مركز التحكيم" : "Court or arbitration venue"}
                  <input value={form.disputeForum} maxLength={180} placeholder={isAr ? "مثال: محاكم القاهرة الاقتصادية" : "e.g., Cairo Courts or DIAC"} onChange={(e) => updateField("disputeForum", e.target.value)} />
                </label>
              </div>
              <label>{isAr ? "بنود إضافية (اختياري)" : "Additional clauses (optional)"}
                <textarea rows={3} value={form.additionalClauses} maxLength={2500} onChange={(e) => updateField("additionalClauses", e.target.value)} />
              </label>
            </div>
          )}

          {step === "preview" && (
            <div className="creator-fields">
              <div className="step-label"><span>05</span> {isAr ? "التصدير والحفظ" : "EXPORT & SAVE"}</div>
              <h2>{isAr ? "تنزيل PDF أو حفظ في حسابك" : "Download PDF or save to your account"}</h2>
              <p className="fact-limit-note">
                {generated.missingItems.length
                  ? (isAr ? `يوجد ${generated.missingItems.length} عناصر ناقصة محددة بوضوح في المعاينة. راجعها واستشر محامياً قبل التوقيع.` : `${generated.missingItems.length} item(s) are still missing and flagged in the preview. Complete them and have local counsel review before signing.`)
                  : (isAr ? "تم تعبئة الحقول الأساسية. تظل المراجعة القانونية مطلوبة قبل التوقيع." : "Core fields are completed. Qualified legal review is still required before signature.")}
              </p>

              <div className="export-actions-row">
                <button type="button" className="primary-button" onClick={downloadPdf}>
                  {isAr ? "تنزيل / طباعة PDF" : "Download / Print PDF"}
                </button>
                <button type="button" className="secondary-button" onClick={downloadMarkdown}>
                  {isAr ? "تنزيل Markdown" : "Download Markdown"}
                </button>
              </div>
              {pdfNotice && <p className="file-error" role="alert">{pdfNotice}</p>}

              <div className="save-consent-box">
                <label className="remember-choice">
                  <input type="checkbox" checked={storageConsent} onChange={(e) => setStorageConsent(e.target.checked)} />
                  <span>{isAr ? "أوافق صراحةً على حفظ بيانات هذا العقد في حسابي على قاعدة البيانات الخاصة بـ LegalMind." : "I explicitly consent to storing this contract draft in my LegalMind account database."}</span>
                </label>
                <button type="button" className="secondary-button" disabled={saving} onClick={() => void saveToAccount()}>
                  {saving ? (isAr ? "جارٍ الحفظ…" : "Saving…") : editingId ? (isAr ? "تحديث العقد المحفوظ" : "Update saved contract") : (isAr ? "حفظ في عقودي" : "Save to My Contracts")}
                </button>
                {saveMessage && <p className="save-ok" role="status">{saveMessage}</p>}
                {saveError && <p className="file-error" role="alert">{saveError}</p>}
              </div>

              {generated.citations.length > 0 && (
                <div className="creator-citations">
                  <strong>{isAr ? "المصادر القانونية المرجعية" : "Authoritative Legal Source References"}</strong>
                  <ul>
                    {generated.citations.map((c) => (
                      <li key={`${c.sourceId}-${c.citation}`}>
                        <a href={c.url} target="_blank" rel="noreferrer">{c.title} · {c.citation}</a>
                        <span>{isAr ? `تاريخ التحقق: ${c.checkedOn}` : `Checked: ${c.checkedOn}`}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="creator-nav-row">
            <button type="button" className="secondary-button" disabled={stepIndex === 0} onClick={() => setStep(steps[stepIndex - 1].key)}>
              {isAr ? "السابق" : "Previous"}
            </button>
            {stepIndex < steps.length - 1 && (
              <button type="button" className="primary-button" onClick={() => setStep(steps[stepIndex + 1].key)}>
                {isAr ? "التالي" : "Next step"}
              </button>
            )}
          </div>
        </section>

        <aside className="contract-preview-pane" aria-label={isAr ? "معاينة العقد" : "Contract preview"}>
          <div className="preview-paper-head">
            <span className="preview-badge">{generated.contractTypeLabel}</span>
            <span className={`preview-status-badge ${generated.missingItems.length ? "warn" : "ok"}`}>
              {generated.missingItems.length
                ? (isAr ? `${generated.missingItems.length} ناقص` : `${generated.missingItems.length} missing`)
                : (isAr ? "مكتمل كمسودة" : "Draft complete")}
            </span>
          </div>
          <h3>{generated.title}</h3>
          <p className="preview-meta">{generated.jurisdiction} · {generated.language === "ar" ? "العربية" : "English"} · {generated.catalogVersion}</p>

          {generated.missingItems.length > 0 && (
            <div className="preview-missing-box">
              <strong>{isAr ? "معلومات مطلوبة قبل التوقيع:" : "Missing before signature:"}</strong>
              <ul>{generated.missingItems.slice(0, 6).map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
          )}

          <div className="preview-clauses">
            {generated.clauses.map((clause) => (
              <article key={clause.number}>
                <h4>{clause.number}. {clause.heading}</h4>
                <p>{clause.body}</p>
              </article>
            ))}
          </div>
          <p className="preview-disclaimer">{generated.disclaimer}</p>
        </aside>
      </div>
    </div>
  );
}
