import { getLegalReferences, Jurisdiction, LEGAL_SOURCE_CATALOG_VERSION, LegalReference } from "@/lib/legal-sources";

export type ContractTypeId =
  | "freelance"
  | "employment"
  | "service"
  | "nda"
  | "rental"
  | "commercial"
  | "sale";

export type ContractFormData = {
  title: string;
  contractType: ContractTypeId;
  jurisdiction: "Egypt" | "United Arab Emirates" | "I’m not sure";
  language: "en" | "ar";
  cityOrRegion: string;
  partyOneName: string;
  partyOneRole: string;
  partyOneDetails: string;
  partyTwoName: string;
  partyTwoRole: string;
  partyTwoDetails: string;
  effectiveDate: string;
  endDate: string;
  duration: string;
  paymentAmount: string;
  currency: string;
  paymentSchedule: string;
  latePaymentTerms: string;
  responsibilities: string;
  deliverablesOrAsset: string;
  confidentiality: boolean;
  confidentialityDuration: string;
  confidentialityDetails: string;
  intellectualProperty: "client-owns" | "provider-owns" | "shared" | "license-only" | "not-applicable";
  ipDetails: string;
  terminationNotice: string;
  terminationTerms: string;
  disputeMethod: "courts" | "arbitration" | "mediation-then-courts";
  disputeForum: string;
  additionalClauses: string;
};

export type GeneratedClause = {
  number: string;
  heading: string;
  body: string;
};

export type ContractCitation = {
  topic: string;
  sourceId: string;
  title: string;
  citation: string;
  url: string;
  checkedOn: string;
  statusNote: string;
  note: string;
};

export type GeneratedContract = {
  title: string;
  subtitle: string;
  contractType: ContractTypeId;
  contractTypeLabel: string;
  jurisdiction: string;
  language: "en" | "ar";
  catalogVersion: string;
  clauses: GeneratedClause[];
  missingItems: string[];
  reviewChecklist: string[];
  citations: ContractCitation[];
  plainText: string;
  disclaimer: string;
  generatedAt: string;
};

export const CONTRACT_TYPES: Array<{
  id: ContractTypeId;
  labelEn: string;
  labelAr: string;
  partyOneEn: string;
  partyTwoEn: string;
  partyOneAr: string;
  partyTwoAr: string;
  defaultTitleEn: string;
  defaultTitleAr: string;
  defaultIp: ContractFormData["intellectualProperty"];
  relatedTopics: string[];
}> = [
  {
    id: "freelance",
    labelEn: "Freelance Agreement",
    labelAr: "عقد عمل حر",
    partyOneEn: "Client",
    partyTwoEn: "Independent Contractor",
    partyOneAr: "العميل",
    partyTwoAr: "المتعاقد المستقل",
    defaultTitleEn: "Freelance Services Agreement",
    defaultTitleAr: "اتفاقية تقديم خدمات عمل حر",
    defaultIp: "client-owns",
    relatedTopics: ["payment-timing", "scope", "ownership", "confidentiality", "termination", "liability"],
  },
  {
    id: "employment",
    labelEn: "Employment Agreement",
    labelAr: "عقد عمل",
    partyOneEn: "Employer",
    partyTwoEn: "Employee",
    partyOneAr: "صاحب العمل",
    partyTwoAr: "الموظف",
    defaultTitleEn: "Employment Agreement",
    defaultTitleAr: "عقد عمل",
    defaultIp: "client-owns",
    relatedTopics: ["payment-timing", "scope", "confidentiality", "termination"],
  },
  {
    id: "service",
    labelEn: "Service Agreement",
    labelAr: "عقد تقديم خدمات",
    partyOneEn: "Client",
    partyTwoEn: "Service Provider",
    partyOneAr: "العميل",
    partyTwoAr: "مقدم الخدمة",
    defaultTitleEn: "Service Agreement",
    defaultTitleAr: "اتفاقية تقديم خدمات",
    defaultIp: "client-owns",
    relatedTopics: ["payment-timing", "scope", "deadlines", "warranties", "termination", "liability"],
  },
  {
    id: "nda",
    labelEn: "Non-Disclosure Agreement (NDA)",
    labelAr: "اتفاقية عدم إفصاح (سرية)",
    partyOneEn: "Disclosing Party",
    partyTwoEn: "Receiving Party",
    partyOneAr: "الطرف المفصح",
    partyTwoAr: "الطرف المتلقي",
    defaultTitleEn: "Non-Disclosure Agreement",
    defaultTitleAr: "اتفاقية عدم إفصاح وسرية المعلومات",
    defaultIp: "provider-owns",
    relatedTopics: ["confidentiality", "data-protection", "termination"],
  },
  {
    id: "rental",
    labelEn: "Rental / Lease Agreement",
    labelAr: "عقد إيجار",
    partyOneEn: "Landlord / Lessor",
    partyTwoEn: "Tenant / Lessee",
    partyOneAr: "المؤجر",
    partyTwoAr: "المستأجر",
    defaultTitleEn: "Rental Agreement",
    defaultTitleAr: "عقد إيجار",
    defaultIp: "not-applicable",
    relatedTopics: ["payment-timing", "termination", "liability", "amendments"],
  },
  {
    id: "commercial",
    labelEn: "Commercial Agreement",
    labelAr: "عقد تجاري",
    partyOneEn: "First Party",
    partyTwoEn: "Second Party",
    partyOneAr: "الطرف الأول",
    partyTwoAr: "الطرف الثاني",
    defaultTitleEn: "Commercial Cooperation Agreement",
    defaultTitleAr: "اتفاقية تعاون تجاري",
    defaultIp: "shared",
    relatedTopics: ["payment-timing", "scope", "confidentiality", "liability", "force-majeure", "termination"],
  },
  {
    id: "sale",
    labelEn: "Sale Agreement",
    labelAr: "عقد بيع",
    partyOneEn: "Seller",
    partyTwoEn: "Buyer",
    partyOneAr: "البائع",
    partyTwoAr: "المشتري",
    defaultTitleEn: "Sale Agreement",
    defaultTitleAr: "عقد بيع",
    defaultIp: "not-applicable",
    relatedTopics: ["payment-timing", "warranties", "deadlines", "liability", "termination"],
  },
];

export function createInitialContractForm(type: ContractTypeId = "freelance", language: "en" | "ar" = "en"): ContractFormData {
  const meta = CONTRACT_TYPES.find((item) => item.id === type) ?? CONTRACT_TYPES[0];
  return {
    title: language === "ar" ? meta.defaultTitleAr : meta.defaultTitleEn,
    contractType: type,
    jurisdiction: "Egypt",
    language,
    cityOrRegion: "",
    partyOneName: "",
    partyOneRole: language === "ar" ? meta.partyOneAr : meta.partyOneEn,
    partyOneDetails: "",
    partyTwoName: "",
    partyTwoRole: language === "ar" ? meta.partyTwoAr : meta.partyTwoEn,
    partyTwoDetails: "",
    effectiveDate: "",
    endDate: "",
    duration: "",
    paymentAmount: "",
    currency: "USD",
    paymentSchedule: "",
    latePaymentTerms: "",
    responsibilities: "",
    deliverablesOrAsset: "",
    confidentiality: true,
    confidentialityDuration: "2 years",
    confidentialityDetails: "",
    intellectualProperty: meta.defaultIp,
    ipDetails: "",
    terminationNotice: "14 days",
    terminationTerms: "",
    disputeMethod: "mediation-then-courts",
    disputeForum: "",
    additionalClauses: "",
  };
}

function placeholder(value: string, fallback: string) {
  return value.trim() || fallback;
}

function ipText(form: ContractFormData, isAr: boolean): string {
  const p1 = placeholder(form.partyOneName, form.partyOneRole || (isAr ? "الطرف الأول" : "Party One"));
  const p2 = placeholder(form.partyTwoName, form.partyTwoRole || (isAr ? "الطرف الثاني" : "Party Two"));
  const extra = form.ipDetails.trim() ? `\n${form.ipDetails.trim()}` : "";
  if (isAr) {
    switch (form.intellectualProperty) {
      case "client-owns":
        return `عند سداد جميع المستحقات المالية بالكامل، تنتقل حقوق الملكية الفكرية الخاصة بالمخرجات الجديدة المنفذة خصيصاً بموجب هذا العقد إلى ${p1} وفقاً للمتطلبات الكتابية للقانون الواجب التطبيق، بينما يحتفظ ${p2} بأدواته وخبراته وأعماله السابقة القائمة قبل هذا العقد.${extra}`;
      case "provider-owns":
        return `يحتفظ ${p2} بكافة حقوق الملكية الفكرية في الأعمال والمنهجيات والأدوات المقدمة أو المطورة، ويُمنح ${p1} حق استخدام محدود وغير حصري بالقدر اللازم لغرض هذا العقد فقط ما لم يُتفق كتابةً على غير ذلك.${extra}`;
      case "shared":
        return `تكون حقوق الملكية الفكرية للمخرجات المشتركة مملوكة بالتشارك بين ${p1} و${p2} وفق حصص ونطاق استخدام يتفق عليه الطرفان كتابةً قبل التسليم النهائي، مع احتفاظ كل طرف بملكيته الفكرية السابقة.${extra}`;
      case "license-only":
        return `يمنح ${p2} الطرف ${p1} ترخيصاً محدوداً وغير حصري وغير قابل للتنازل لاستخدام المخرجات للأغراض المتفق عليها في هذا العقد، دون نقل الملكية الفكرية الأصلية.${extra}`;
      default:
        return `لا ينطوي هذا العقد بطبيعته على نقل حقوق ملكية فكرية، ما لم يتم تحديد خلاف ذلك كتابةً في ملحق موقع من الطرفين.${extra}`;
    }
  }
  switch (form.intellectualProperty) {
    case "client-owns":
      return `Subject to full and final payment of all fees due, rights in newly created deliverables prepared specifically under this Agreement are intended to be assigned to ${p1}, subject to any written transfer formalities required under applicable law. ${p2} retains ownership of pre-existing materials, templates, tools, and general know-how.${extra}`;
    case "provider-owns":
      return `${p2} retains all intellectual property rights in all materials, methodologies, and deliverables created or supplied under this Agreement. ${p1} receives a limited, non-exclusive right to use such deliverables solely for the agreed purpose unless otherwise agreed in writing.${extra}`;
    case "shared":
      return `Jointly developed deliverables shall be co-owned by ${p1} and ${p2} in proportions and usage scope confirmed in writing before final delivery. Each party retains sole ownership of its pre-existing intellectual property.${extra}`;
    case "license-only":
      return `${p2} grants ${p1} a limited, non-exclusive, non-transferable license to use the deliverables solely for the business purposes described in this Agreement, without transferring underlying ownership.${extra}`;
    default:
      return `This Agreement does not contemplate the transfer of intellectual property rights unless expressly agreed in a signed written addendum.${extra}`;
  }
}

function disputeText(form: ContractFormData, isAr: boolean): string {
  const forum = placeholder(
    form.disputeForum,
    form.cityOrRegion.trim() || (form.jurisdiction === "United Arab Emirates" ? (isAr ? "المحاكم المختصة في دولة الإمارات العربية المتحدة" : "the competent courts of the United Arab Emirates") : form.jurisdiction === "Egypt" ? (isAr ? "المحاكم المختصة في جمهورية مصر العربية" : "the competent courts of the Arab Republic of Egypt") : (isAr ? "[تُحدد المحكمة أو مركز التحكيم المختص]" : "[Specify competent court or arbitration center]")),
  );
  if (isAr) {
    if (form.disputeMethod === "arbitration") {
      return `يحاول الطرفان تسوية أي نزاع ودياً خلال خمسة عشر (15) يوماً من تاريخ الإخطار الكتابي. إذا تعذرت التسوية الودية، يُحال النزاع إلى التحكيم أمام: ${forum} وفقاً لقواعد التحكيم المعمول بها ولغة الإجراءات المتفق عليها كتابةً.`;
    }
    if (form.disputeMethod === "mediation-then-courts") {
      return `يلتزم الطرفان أولاً بمحاولة تسوية أي نزاع ودياً أو عن طريق الوساطة خلال خمسة عشر (15) يوماً من تاريخ الإخطار الكتابي. وإذا تعذرت التسوية، ينعقد الاختصاص إلى: ${forum}.`;
    }
    return `تخضع أي منازعات تنشأ عن تفسير أو تنفيذ هذا العقد للاختصاص القضائي لدى: ${forum}.`;
  }
  if (form.disputeMethod === "arbitration") {
    return `The parties shall first attempt to resolve any dispute amicably within fifteen (15) days of written notice. Failing resolution, the dispute shall be referred to arbitration at ${forum}, under the applicable arbitration rules and language confirmed in writing by the parties.`;
  }
  if (form.disputeMethod === "mediation-then-courts") {
    return `The parties shall first seek to resolve any dispute in good faith through direct negotiation or mediation within fifteen (15) days of written notice. If unresolved, the dispute shall be submitted to the jurisdiction of ${forum}.`;
  }
  return `Any dispute arising out of or relating to this Agreement shall be subject to the jurisdiction of ${forum}.`;
}

function mapCitations(jurisdiction: Jurisdiction, topics: string[], isAr: boolean): ContractCitation[] {
  const results = getLegalReferences(jurisdiction, topics);
  const seen = new Set<string>();
  const citations: ContractCitation[] = [];
  for (const item of results) {
    for (const ref of item.references as (LegalReference & { topic: string })[]) {
      const key = `${ref.sourceId}::${ref.citation}`;
      if (seen.has(key)) continue;
      seen.add(key);
      citations.push({
        topic: ref.topic || item.findingId,
        sourceId: ref.sourceId,
        title: ref.title,
        citation: ref.citation,
        url: ref.url,
        checkedOn: ref.checkedOn,
        statusNote: isAr ? ref.sourceNoteAr : ref.sourceNote,
        note: ref.note,
      });
    }
  }
  return citations;
}

export function generateContractDocument(form: ContractFormData): GeneratedContract {
  const isAr = form.language === "ar";
  const meta = CONTRACT_TYPES.find((item) => item.id === form.contractType) ?? CONTRACT_TYPES[0];
  const label = isAr ? meta.labelAr : meta.labelEn;
  const title = form.title.trim() || (isAr ? meta.defaultTitleAr : meta.defaultTitleEn);
  const missingItems: string[] = [];

  if (!form.partyOneName.trim()) missingItems.push(isAr ? `اسم ${form.partyOneRole || meta.partyOneAr}` : `${form.partyOneRole || meta.partyOneEn} legal name`);
  if (!form.partyOneDetails.trim()) missingItems.push(isAr ? `بيانات الهوية/السجل والعنوان لـ ${form.partyOneRole || meta.partyOneAr}` : `${form.partyOneRole || meta.partyOneEn} address / ID / registration details`);
  if (!form.partyTwoName.trim()) missingItems.push(isAr ? `اسم ${form.partyTwoRole || meta.partyTwoAr}` : `${form.partyTwoRole || meta.partyTwoEn} legal name`);
  if (!form.partyTwoDetails.trim()) missingItems.push(isAr ? `بيانات الهوية/السجل والعنوان لـ ${form.partyTwoRole || meta.partyTwoAr}` : `${form.partyTwoRole || meta.partyTwoEn} address / ID / registration details`);
  if (!form.effectiveDate.trim()) missingItems.push(isAr ? "تاريخ بدء العقد (تاريخ السريان)" : "Effective / start date");
  if (!form.duration.trim() && !form.endDate.trim()) missingItems.push(isAr ? "مدة العقد أو تاريخ الانتهاء" : "Contract duration or end date");
  if (form.contractType !== "nda" && !form.paymentAmount.trim()) missingItems.push(isAr ? "قيمة المقابل المالي والعملة" : "Payment amount and currency");
  if (form.contractType !== "nda" && !form.paymentSchedule.trim()) missingItems.push(isAr ? "جدول وطريقة الدفع" : "Payment schedule and method");
  if (!form.responsibilities.trim()) missingItems.push(isAr ? "نطاق الالتزامات والمسؤوليات التفصيلية" : "Detailed scope and party responsibilities");
  if (!form.terminationNotice.trim()) missingItems.push(isAr ? "مدة الإخطار قبل الإنهاء" : "Termination notice period");
  if (!form.disputeForum.trim()) missingItems.push(isAr ? "المحكمة المختصة أو مركز التحكيم المحدد" : "Specific court or arbitration venue");
  if (form.jurisdiction === "I’m not sure") missingItems.push(isAr ? "تحديد الدولة والقانون الواجب التطبيق" : "Confirmed country and governing law");

  const p1Name = placeholder(form.partyOneName, isAr ? "[اسم الطرف الأول]" : "[Party One Legal Name]");
  const p2Name = placeholder(form.partyTwoName, isAr ? "[اسم الطرف الثاني]" : "[Party Two Legal Name]");
  const p1Role = form.partyOneRole.trim() || (isAr ? meta.partyOneAr : meta.partyOneEn);
  const p2Role = form.partyTwoRole.trim() || (isAr ? meta.partyTwoAr : meta.partyTwoEn);
  const effDate = placeholder(form.effectiveDate, isAr ? "[تاريخ السريان]" : "[Effective Date]");
  const termText = form.endDate.trim()
    ? (isAr ? `يبدأ من ${effDate} ويستمر حتى ${form.endDate.trim()}` : `commences on ${effDate} and continues until ${form.endDate.trim()}`)
    : form.duration.trim()
      ? (isAr ? `يبدأ من ${effDate} ولمدة ${form.duration.trim()}` : `commences on ${effDate} for a term of ${form.duration.trim()}`)
      : (isAr ? `يبدأ من ${effDate} ولمدة [تُحدد المدة أو تاريخ الانتهاء]` : `commences on ${effDate} for [Specify Duration or End Date]`);
  const govLawText = form.jurisdiction === "Egypt"
    ? (isAr ? "قوانين جمهورية مصر العربية" : "the laws of the Arab Republic of Egypt")
    : form.jurisdiction === "United Arab Emirates"
      ? (isAr ? "القوانين الاتحادية لدولة الإمارات العربية المتحدة (مع التحقق من أي قواعد إماراتية محلية أو مناطق حرة)" : "the federal laws of the United Arab Emirates (verify any applicable emirate-level or free-zone rules)")
      : (isAr ? "[يُحدد القانون الواجب التطبيق]" : "[Specify Governing Law]");

  const paymentBody = form.contractType === "nda"
    ? (isAr ? "لا يترتب على هذه الاتفاقية أي مقابل مالي متبادل ما لم يُتفق على خلاف ذلك كتابةً." : "No monetary consideration is payable under this Agreement unless otherwise agreed in writing by both parties.")
    : isAr
      ? `القيمة المتفق عليها: ${placeholder(form.paymentAmount, "[المبلغ]")} ${form.currency}.\nجدول وطريقة السداد: ${placeholder(form.paymentSchedule, "[حدد مواعيد الدفع وطريقة التحويل والفوترة]")}.${form.latePaymentTerms.trim() ? `\nأحكام التأخير في السداد: ${form.latePaymentTerms.trim()}` : "\nتُراجع أحكام التأخير والضرائب والاستقطاعات وفقاً للقانون الواجب التطبيق قبل التوقيع."}`
      : `Agreed Compensation / Price: ${placeholder(form.paymentAmount, "[Amount]")} ${form.currency}.\nPayment Schedule & Method: ${placeholder(form.paymentSchedule, "[Specify milestone dates, invoice cycle, and bank/payment method]")}.${form.latePaymentTerms.trim() ? `\nLate Payment Terms: ${form.latePaymentTerms.trim()}` : "\nConfirm applicable taxes, withholding, and late-payment terms with local counsel prior to signature."}`;

  const confBody = form.confidentiality
    ? isAr
      ? `يلتزم الطرفان بالحفاظ على سرية كافة المعلومات غير العامة المتبادلة بموجب هذا العقد وعدم استخدامها إلا لتنفيذه، وعدم إفشائها لأي طرف ثالث إلا بموافقة كتابية مسبقة أو بمقتضى القانون. تسري هذه السرية أثناء مدة العقد ولمدة ${placeholder(form.confidentialityDuration, "سنتين (2)")} بعد انتهائه.${form.confidentialityDetails.trim() ? `\n${form.confidentialityDetails.trim()}` : ""}`
      : `Both parties shall keep confidential all non-public technical, financial, commercial, or personal information disclosed in connection with this Agreement and shall use it solely to perform their obligations hereunder. This obligation survives for ${placeholder(form.confidentialityDuration, "two (2) years")} after termination or expiration, except where disclosure is required by law.${form.confidentialityDetails.trim() ? `\n${form.confidentialityDetails.trim()}` : ""}`
    : isAr
      ? "لا ينطبق بند سرية إضافي خاص ما لم يتفق الطرفان كتابةً في ملحق مستقل."
      : "No supplemental confidentiality restriction is selected beyond any obligations imposed by applicable law.";

  const termBody = isAr
    ? `يجوز لأي طرف إنهاء هذا العقد بإخطار كتابي مسبق مدته ${placeholder(form.terminationNotice, "14 يوماً")} في حالة الإخلال الجوهري الذي لم يُعالج خلال مهلة مناسبة، أو وفقاً للشروط التالية: ${placeholder(form.terminationTerms, "يُحدد أي حق في الإنهاء دون سبب، والمبالغ المستحقة عن الأعمال المنجزة حتى تاريخ الإنهاء، وتسليم المواد والملفات.")}`
    : `Either party may terminate this Agreement upon ${placeholder(form.terminationNotice, "fourteen (14) days'")} prior written notice for material breach not cured within that period, or as otherwise stated here: ${placeholder(form.terminationTerms, "[Specify termination-for-convenience rights, payment for completed work, and return of materials/access.]")}`;

  const clauses: GeneratedClause[] = isAr
    ? [
      { number: "1", heading: "أطراف العقد", body: `أُبرمت هذه الاتفاقية بين:\n• الطرف الأول (${p1Role}): ${p1Name}\n  البيانات: ${placeholder(form.partyOneDetails, "[العنوان، رقم الهوية/السجل التجاري، البريد الإلكتروني]")}\n• الطرف الثاني (${p2Role}): ${p2Name}\n  البيانات: ${placeholder(form.partyTwoDetails, "[العنوان، رقم الهوية/السجل التجاري، البريد الإلكتروني]")}` },
      { number: "2", heading: "موضوع العقد والتعريفات", body: `يهدف هذا العقد (${label}) إلى تنظيم العلاقة التعاقدية بين الطرفين بشأن: ${placeholder(form.deliverablesOrAsset, "[وصف موجز للخدمة أو العمل أو الأصل أو المشروع محل العقد]")}.` },
      { number: "3", heading: "المدة وتاريخ السريان", body: `يسري هذا العقد ${termText}، ولا يُجدد إلا بموافقة كتابية صريحة من الطرفين ما لم يُنص على خلاف ذلك.` },
      { number: "4", heading: "الالتزامات والمسؤوليات", body: placeholder(form.responsibilities, "[تُفصّل هنا مسؤوليات كل طرف ومواعيد التسليم ومعايير القبول والمراجعات المتفق عليها.]") },
      { number: "5", heading: "المقابل المالي وشروط الدفع", body: paymentBody },
      { number: "6", heading: "السرية وحماية المعلومات", body: confBody },
      { number: "7", heading: "الملكية الفكرية", body: ipText(form, true) },
      { number: "8", heading: "الإنهاء وآثاره", body: termBody },
      { number: "9", heading: "تسوية المنازعات", body: disputeText(form, true) },
      { number: "10", heading: "القانون الواجب التطبيق", body: `يخضع هذا العقد ويُفسر وفقاً لـ ${govLawText}${form.cityOrRegion.trim() ? ` (${form.cityOrRegion.trim()})` : ""}. يُرجى التحقق من أي قواعد آمرة أو تنظيمية خاصة بنوع العقد (مثل قانون العمل أو الإيجار أو حماية البيانات).` },
      { number: "11", heading: "أحكام عامة", body: "لا يجوز تعديل هذا العقد إلا كتابةً بتوقيع الطرفين. إذا تقرر بطلان أي بند، يبقى باقي العقد سارياً بقدر الإمكان. تمثل هذه الوثيقة كامل الاتفاق بين الطرفين بشأن موضوعها." },
    ]
    : [
      { number: "1", heading: "Parties", body: `This Agreement is entered into between:\n• First Party (${p1Role}): ${p1Name}\n  Details: ${placeholder(form.partyOneDetails, "[Address, ID / Registration No., Email]")}\n• Second Party (${p2Role}): ${p2Name}\n  Details: ${placeholder(form.partyTwoDetails, "[Address, ID / Registration No., Email]")}` },
      { number: "2", heading: "Purpose & Subject Matter", body: `This ${label} sets out the commercial terms between the parties regarding: ${placeholder(form.deliverablesOrAsset, "[Brief description of the services, deliverables, asset, property, or goods covered by this Agreement.]")}` },
      { number: "3", heading: "Effective Date & Duration", body: `This Agreement ${termText}. Any renewal or extension requires written agreement signed by both parties unless expressly stated otherwise.` },
      { number: "4", heading: "Responsibilities & Scope", body: placeholder(form.responsibilities, "[Set out each party's specific duties, deliverables, milestones, review/acceptance criteria, and cooperation obligations.]") },
      { number: "5", heading: "Payment Terms", body: paymentBody },
      { number: "6", heading: "Confidentiality", body: confBody },
      { number: "7", heading: "Intellectual Property", body: ipText(form, false) },
      { number: "8", heading: "Termination", body: termBody },
      { number: "9", heading: "Dispute Resolution", body: disputeText(form, false) },
      { number: "10", heading: "Governing Law", body: `This Agreement shall be governed by and construed in accordance with ${govLawText}${form.cityOrRegion.trim() ? ` (${form.cityOrRegion.trim()})` : ""}. Verify mandatory statutory rules applicable to this contract type (for example, labor, tenancy, or data-protection statutes).` },
      { number: "11", heading: "General Provisions", body: "No amendment or waiver is effective unless made in writing and signed by authorized representatives of both parties. If any clause is held unenforceable, the remaining clauses continue in effect to the fullest extent permitted by law. This document reflects the entire draft agreement between the parties." },
    ];

  if (form.additionalClauses.trim()) {
    clauses.push({
      number: "12",
      heading: isAr ? "شروط إضافية" : "Additional Clauses",
      body: form.additionalClauses.trim(),
    });
  }

  const citations = mapCitations(form.jurisdiction, meta.relatedTopics, isAr);

  const reviewChecklist = isAr
    ? [
      "تحقق من الأسماء القانونية الكاملة والهويات وأرقام السجل التجاري وصلاحية الموقعين.",
      form.contractType === "employment" ? "تأكد من توافق بنود الأجر والإجازات وفترة الاختبار وإنهاء الخدمة مع قانون العمل الساري." : "راجع الضرائب والرسوم الحكومية وأحكام التأخير في السداد.",
      form.contractType === "rental" ? "تحقق من شروط التسجيل العقاري الرسمية (مثل إيجاري في الإمارات أو إثبات التاريخ في مصر إن لزم)." : "تأكد من وضوح نطاق العمل ومعايير التسليم والقبول.",
      "راجع هذا المسودة مع محامٍ مؤهل في الاختصاص المحدد قبل التوقيع.",
    ]
    : [
      "Verify full legal names, national ID / commercial registration numbers, and signing authority.",
      form.contractType === "employment" ? "Confirm salary, leave, probation, and termination terms comply with current mandatory labor legislation." : "Confirm tax, VAT, withholding, and late-payment terms for the selected jurisdiction.",
      form.contractType === "rental" ? "Verify mandatory lease registration rules (e.g., Ejari/local tenancy registration where applicable)." : "Confirm deliverables, acceptance criteria, and milestone definitions leave no ambiguity.",
      "Have qualified local counsel review this draft before treating it as ready for signature.",
    ];

  const disclaimer = isAr
    ? "تنبيه مهم: هذه مسودة منظمة أعدتها LegalMind لمساعدتك في التخطيط والمراجعة، وليست استشارة قانونية أو عقداً جاهزاً للتوقيع تلقائياً. يجب استكمال البنود الناقصة ومراجعة الوثيقة من قِبل محامٍ مؤهل في الاختصاص المختار قبل التوقيع."
    : "Important notice: This is a structured draft generated by LegalMind for discussion and preparation only. It is not legal advice or a lawyer-approved final contract. Complete all missing items and have qualified local counsel review this document before signing.";

  const plainLines = [
    title.toUpperCase(),
    `${isAr ? "نوع العقد" : "Contract Type"}: ${label}`,
    `${isAr ? "الاختصاص" : "Jurisdiction"}: ${form.jurisdiction}${form.cityOrRegion.trim() ? ` — ${form.cityOrRegion.trim()}` : ""}`,
    `${isAr ? "إصدار سجل المصادر" : "Legal source catalog"}: ${LEGAL_SOURCE_CATALOG_VERSION}`,
    "",
    ...clauses.flatMap((c) => [`${c.number}. ${c.heading}`, c.body, ""]),
    isAr ? "التوقيعات" : "SIGNATURES",
    `${p1Role}: ${p1Name}\n${isAr ? "التوقيع" : "Signature"}: ___________________________   ${isAr ? "التاريخ" : "Date"}: ______________`,
    "",
    `${p2Role}: ${p2Name}\n${isAr ? "التوقيع" : "Signature"}: ___________________________   ${isAr ? "التاريخ" : "Date"}: ______________`,
    "",
    ...(citations.length ? [isAr ? "مراجع قانونية للبحث (تتطلب التحقق)" : "LEGAL SOURCE REFERENCES (VERIFY CURRENT LAW)", ...citations.map((c) => `- ${c.title} (${c.citation}) — ${c.checkedOn} — ${c.url}`), ""] : []),
    disclaimer,
  ];

  return {
    title,
    subtitle: label,
    contractType: form.contractType,
    contractTypeLabel: label,
    jurisdiction: form.jurisdiction,
    language: form.language,
    catalogVersion: LEGAL_SOURCE_CATALOG_VERSION,
    clauses,
    missingItems,
    reviewChecklist,
    citations,
    plainText: plainLines.join("\n"),
    disclaimer,
    generatedAt: new Date().toISOString().slice(0, 10),
  };
}
