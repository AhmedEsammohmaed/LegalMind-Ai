import { getEvidenceTaxonomy, type EvidenceTaxonomyLabel } from "@/lib/evidence-taxonomy";

type Language = "ar" | "en";
type InsightCopy = { impact: string; nextStep: string };
export type ContractReviewInsight = InsightCopy & {
  focus: EvidenceTaxonomyLabel;
  focusLabel: string;
  method: "topic-guidance";
  signalText: string | null;
};

// Conditional commercial guidance for discussion. These are review prompts,
// and do not determine whether the clause creates the described outcome.
const guidance: Record<string, Record<Language, InsightCopy>> = {
  "payment-contingent": {
    en: { impact: "If payment depends on subjective acceptance, cash flow may be delayed while work is disputed.", nextStep: "Discuss measurable acceptance criteria, a review period and a payment date after acceptance." },
    ar: { impact: "إذا ارتبط السداد بقبول تقديري فقد يتأخر تحصيل الأتعاب عند الخلاف على العمل.", nextStep: "ناقش معايير قبول قابلة للقياس ومدة للمراجعة وتاريخاً للسداد بعد القبول." },
  },
  "payment-timing": {
    en: { impact: "An unclear starting event can make the payment date difficult to track.", nextStep: "Ask to name the event that starts the payment period and how invoice receipt is confirmed." },
    ar: { impact: "قد يصعب تحديد موعد السداد إذا لم يتضح الحدث الذي تبدأ منه المهلة.", nextStep: "اطلب تحديد الحدث الذي تبدأ منه مهلة السداد وكيفية تأكيد استلام الفاتورة." },
  },
  scope: {
    en: { impact: "Unclear deliverables can lead to extra work or disagreement over completion.", nextStep: "List deliverables, acceptance criteria, dependencies and how extra work will be agreed." },
    ar: { impact: "قد يؤدي غموض المخرجات إلى عمل إضافي أو خلاف حول اكتمال التسليم.", nextStep: "حدد المخرجات ومعايير قبولها والاعتماديات وآلية الاتفاق على العمل الإضافي." },
  },
  deadlines: {
    en: { impact: "A fixed date may be difficult to meet if required inputs or approvals arrive late.", nextStep: "Discuss dependencies, review periods and how the schedule changes when inputs arrive late." },
    ar: { impact: "قد يصعب الالتزام بموعد ثابت إذا تأخرت المعلومات أو الموافقات المطلوبة.", nextStep: "ناقش الاعتماديات ومدد المراجعة وكيف يتغير الجدول عند تأخر المدخلات." },
  },
  termination: {
    en: { impact: "Ending the agreement may leave work in progress or unpaid invoices unresolved.", nextStep: "Clarify notice, any opportunity to correct a breach, and payment for completed and ongoing work." },
    ar: { impact: "قد يترك إنهاء الاتفاق أعمالاً جارية أو فواتير غير مدفوعة دون تسوية.", nextStep: "وضح الإشعار وفرصة معالجة الإخلال والمقابل عن العمل المنجز والجاري." },
  },
  ownership: {
    en: { impact: "A broad transfer could affect reuse of existing tools or work before payment.", nextStep: "Separate existing materials from new deliverables and discuss when any transfer takes effect." },
    ar: { impact: "قد يؤثر نقل الحقوق بصياغة واسعة في إعادة استخدام الأدوات السابقة أو في حقوق العمل قبل السداد.", nextStep: "افصل المواد السابقة عن المخرجات الجديدة وناقش توقيت سريان نقل الحقوق." },
  },
  liability: {
    en: { impact: "Broad responsibility for losses may expose a party to costs beyond the project fee.", nextStep: "Discuss which losses are covered, any cap and exceptions, and whether responsibilities are mutual." },
    ar: { impact: "قد تعرض المسؤولية الواسعة أحد الأطراف لتكاليف تتجاوز أتعاب المشروع.", nextStep: "ناقش أنواع الخسائر المشمولة وأي حد للمسؤولية واستثناءاته ومدى تبادل الالتزامات." },
  },
  confidentiality: {
    en: { impact: "Unclear disclosure rules may complicate sharing information with advisers or collaborators.", nextStep: "Define protected information, permitted recipients, exclusions and the duration of the duty." },
    ar: { impact: "قد تعقد قواعد الإفصاح غير الواضحة مشاركة المعلومات مع المستشارين أو المتعاونين.", nextStep: "حدد المعلومات المحمية والمستلمين المسموح لهم والاستثناءات ومدة الالتزام." },
  },
  "data-protection": {
    en: { impact: "Unclear handling responsibilities can leave parties unsure who responds to a data request.", nextStep: "Identify the data, permitted purposes, responsible parties and arrangements for return or deletion." },
    ar: { impact: "قد يترك غموض مسؤوليات التعامل مع البيانات الأطراف غير متأكدة ممن يجيب عن طلبات البيانات.", nextStep: "حدد البيانات والأغراض المسموحة والأطراف المسؤولة وآلية الإعادة أو الحذف." },
  },
  renewal: {
    en: { impact: "A renewal term can extend commitments if a notice deadline is missed.", nextStep: "Confirm the renewal period, notice deadline and delivery method. Record any dates once confirmed." },
    ar: { impact: "قد يمتد الالتزام عند التجديد إذا فات موعد الإشعار.", nextStep: "أكد مدة التجديد وموعد الإشعار وطريقة إرساله، وسجل التواريخ بعد تأكيدها." },
  },
  exclusivity: {
    en: { impact: "A broad restriction may limit work for other clients.", nextStep: "Discuss the activities, clients, territory and duration covered by the restriction." },
    ar: { impact: "قد يقيد الشرط الواسع العمل مع عملاء آخرين.", nextStep: "ناقش الأنشطة والعملاء والمنطقة والمدة التي يشملها القيد." },
  },
  expenses: {
    en: { impact: "Unclear reimbursement terms may leave project costs unpaid.", nextStep: "Agree which costs require approval, what receipts are needed and when reimbursement is due." },
    ar: { impact: "قد تبقى تكاليف المشروع دون تعويض إذا لم تتضح شروط استردادها.", nextStep: "اتفق على التكاليف التي تحتاج موافقة والمستندات المطلوبة وموعد الاسترداد." },
  },
  warranties: {
    en: { impact: "A broad promise may be difficult to meet if outcomes depend on factors outside your control.", nextStep: "Clarify what is promised, for how long and what correction process is available." },
    ar: { impact: "قد يصعب الوفاء بتعهد واسع إذا اعتمدت النتائج على عوامل خارج السيطرة.", nextStep: "وضح نطاق التعهد ومدته وإجراءات التصحيح المتاحة." },
  },
  "force-majeure": {
    en: { impact: "A prolonged disruption may affect delivery or payment while work is paused.", nextStep: "Clarify covered events, notice, mitigation and what happens if the interruption continues." },
    ar: { impact: "قد يؤثر الانقطاع الطويل في التسليم أو السداد أثناء توقف العمل.", nextStep: "وضح الأحداث المشمولة والإشعار وتخفيف الأثر وما يحدث إذا استمر الانقطاع." },
  },
  subcontracting: {
    en: { impact: "Restrictions on delegation may affect staffing and delivery plans.", nextStep: "Clarify when consent is needed and who remains responsible for delegated work." },
    ar: { impact: "قد تؤثر قيود التفويض في توزيع العمل وخطط التسليم.", nextStep: "وضح متى تلزم الموافقة ومن يظل مسؤولاً عن العمل المفوض." },
  },
  notices: {
    en: { impact: "A notice sent by the wrong method may not be treated as received when expected.", nextStep: "Confirm notice addresses, permitted methods and when receipt is recorded." },
    ar: { impact: "قد لا يعد الإشعار مستلماً في الوقت المتوقع إذا أرسل بطريقة غير معتمدة.", nextStep: "أكد عناوين الإشعارات وطرق الإرسال المسموحة ووقت إثبات الاستلام." },
  },
  amendments: {
    en: { impact: "Informal changes can lead to disagreement over fees and delivery dates.", nextStep: "Agree who approves changes and how scope, price and timing will be recorded." },
    ar: { impact: "قد تؤدي التغييرات غير الموثقة إلى خلاف حول الأتعاب ومواعيد التسليم.", nextStep: "اتفق على من يعتمد التغييرات وكيف يوثق النطاق والسعر والموعد." },
  },
  "late-payment": {
    en: { impact: "Late charges may change the amount claimed after a missed payment date.", nextStep: "Clarify the due date, calculation method and any notice or correction period. Ask local counsel about applicability." },
    ar: { impact: "قد تغير رسوم التأخير المبلغ المطالب به بعد فوات موعد السداد.", nextStep: "وضح تاريخ الاستحقاق وطريقة الحساب وأي إشعار أو مهلة معالجة، وراجع الانطباق مع محامٍ محلي." },
  },
  disputes: {
    en: { impact: "A distant forum or unfamiliar process may increase the time and cost of resolving a dispute.", nextStep: "Confirm the stated law, forum and process with qualified counsel and discuss practical access." },
    ar: { impact: "قد تزيد جهة بعيدة أو إجراءات غير مألوفة من وقت وتكلفة حل النزاع.", nextStep: "أكد القانون والجهة والإجراءات مع محامٍ مؤهل وناقش سهولة الوصول إليها." },
  },
};

const signals: Record<string, Array<{ pattern: RegExp; copy: Record<Language, InsightCopy> }>> = {
  liability: [{
    pattern: /unlimited liability|liability (?:is )?unlimited|مسؤولية غير محدودة|مسئولية غير محدودة/iu,
    copy: {
      en: { impact: "If this wording removes a cap, a claim could exceed the project value. Check exceptions and related clauses.", nextStep: "Ask which claims are capped and which exceptions apply. Discuss a cap appropriate to the work." },
      ar: { impact: "إذا ألغت الصياغة الحد الأقصى فقد تتجاوز المطالبة قيمة المشروع. راجع الاستثناءات والبنود المرتبطة.", nextStep: "اسأل عن المطالبات المحددة بسقف والاستثناءات، وناقش سقفاً يناسب العمل." },
    },
  }],
  termination: [{
    pattern: /without (?:cause|notice)|for convenience|دون (?:سبب|إشعار|إخطار)|بدون (?:سبب|إشعار|إخطار)/iu,
    copy: {
      en: { impact: "If a party can end the work without cause or notice, scheduled work and income may change suddenly.", nextStep: "Clarify who can end the work, any notice period, and payment for completed or ongoing work." },
      ar: { impact: "إذا أمكن إنهاء العمل دون سبب أو إشعار فقد تتغير الأعمال والدخل فجأة.", nextStep: "وضح من يملك الإنهاء ومدة الإشعار والمقابل عن العمل المنجز والجاري." },
    },
  }],
  renewal: [{
    pattern: /auto(?:matic(?:ally)?)?[- ]?renew(?:al|s)?|التجديد التلقائي|يتجدد[^.!؟\n]{0,30}تلقائياً/iu,
    copy: {
      en: { impact: "If renewal occurs automatically, missing the notice window may extend the agreement.", nextStep: "Confirm the renewal date and opt-out process, and discuss a reminder before the notice window." },
      ar: { impact: "إذا كان التجديد تلقائياً فقد يمتد الاتفاق عند فوات مهلة الإشعار.", nextStep: "أكد تاريخ التجديد وآلية رفضه وناقش تذكيراً قبل بدء مهلة الإشعار." },
    },
  }],
  "payment-contingent": [{
    pattern: /sole discretion|absolute discretion|satisfaction of (?:the )?client|التقدير المطلق|تقدير العميل وحده|رضا العميل/iu,
    copy: {
      en: { impact: "If acceptance is left to one party's discretion, payment timing may be difficult to predict.", nextStep: "Discuss measurable acceptance criteria and a deadline for feedback." },
      ar: { impact: "إذا تُرك القبول لتقدير طرف واحد فقد يصعب توقع موعد السداد.", nextStep: "ناقش معايير قبول قابلة للقياس وموعداً نهائياً لإبداء الملاحظات." },
    },
  }],
  ownership: [{
    pattern: /all rights|upon creation|حقوق كافة|جميع الحقوق|فور الإنشاء/iu,
    copy: {
      en: { impact: "If the transfer covers all rights or takes effect on creation, reuse and payment leverage may be affected.", nextStep: "Identify pre-existing materials and confirm the transfer scope and timing." },
      ar: { impact: "إذا شمل النقل جميع الحقوق أو سرى عند الإنشاء فقد تتأثر إعادة الاستخدام والقدرة على ربط النقل بالسداد.", nextStep: "حدد المواد السابقة وأكد نطاق نقل الحقوق وتوقيته." },
    },
  }],
};

export function getContractReviewInsight(id: string, language: Language, evidence = ""): ContractReviewInsight {
  const taxonomy = getEvidenceTaxonomy(id);
  const copy = guidance[id]?.[language] ?? (language === "ar"
    ? { impact: "قد يؤثر هذا البند في التزامات الأطراف بحسب سياقه.", nextStep: "راجع البند مع الأحكام المرتبطة وحدد ما يحتاج إلى توضيح." }
    : { impact: "This wording may affect the parties' obligations depending on context.", nextStep: "Review the clause alongside related terms and identify what needs clarification." });
  const signal = signals[id]?.map((entry) => ({ entry, match: entry.pattern.exec(evidence) })).find((item) => item.match);
  return {
    ...(signal ? signal.entry.copy[language] : copy),
    focus: taxonomy.label, focusLabel: language === "ar" ? taxonomy.displayAr : taxonomy.displayEn,
    method: "topic-guidance", signalText: signal?.match?.[0] ?? null,
  };
}
