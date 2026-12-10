const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const sourcePath = path.join(root, "lib", "legal-analysis.ts");
const compiled = ts.transpileModule(fs.readFileSync(sourcePath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(sourcePath, module);
loaded.filename = sourcePath;
loaded.paths = module.paths;
loaded._compile(compiled, sourcePath);
const { analyzeContract } = loaded.exports;
const factsPath = path.join(root, "lib", "contract-facts.ts");
const factsCompiled = ts.transpileModule(fs.readFileSync(factsPath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const factsModule = new Module(factsPath, module);
factsModule.filename = factsPath;
factsModule.paths = module.paths;
factsModule._compile(factsCompiled, factsPath);
const { extractContractFacts } = factsModule.exports;
const ocrReviewPath = path.join(root, "lib", "ocr-review.ts");
const ocrReviewCompiled = ts.transpileModule(fs.readFileSync(ocrReviewPath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const ocrReviewModule = new Module(ocrReviewPath, module);
ocrReviewModule.filename = ocrReviewPath;
ocrReviewModule.paths = module.paths;
ocrReviewModule._compile(ocrReviewCompiled, ocrReviewPath);
const { findOcrReviewWarnings } = ocrReviewModule.exports;
const structurePath = path.join(root, "lib", "contract-structure.ts");
const structureCompiled = ts.transpileModule(fs.readFileSync(structurePath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const structureModule = new Module(structurePath, module);
structureModule.filename = structurePath;
structureModule.paths = module.paths;
structureModule._compile(structureCompiled, structurePath);
const { extractContractSections } = structureModule.exports;
const partiesPath = path.join(root, "lib", "contract-parties.ts");
const partiesCompiled = ts.transpileModule(fs.readFileSync(partiesPath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const partiesModule = new Module(partiesPath, module);
partiesModule.filename = partiesPath;
partiesModule.paths = module.paths;
partiesModule._compile(partiesCompiled, partiesPath);
const { extractPartyCandidates } = partiesModule.exports;
const jurisdictionTermsPath = path.join(root, "lib", "contract-jurisdiction-terms.ts");
const jurisdictionTermsCompiled = ts.transpileModule(fs.readFileSync(jurisdictionTermsPath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const jurisdictionTermsModule = new Module(jurisdictionTermsPath, module);
jurisdictionTermsModule.filename = jurisdictionTermsPath;
jurisdictionTermsModule.paths = module.paths;
jurisdictionTermsModule._compile(jurisdictionTermsCompiled, jurisdictionTermsPath);
const { extractContractJurisdictionTerms } = jurisdictionTermsModule.exports;
const chatContextPath = path.join(root, "lib", "contract-chat-context.ts");
const chatContextCompiled = ts.transpileModule(fs.readFileSync(chatContextPath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const chatContextModule = new Module(chatContextPath, module);
chatContextModule.filename = chatContextPath;
chatContextModule.paths = module.paths;
chatContextModule._compile(chatContextCompiled, chatContextPath);
const { selectContractChatSources } = chatContextModule.exports;
const obligationsPath = path.join(root, "lib", "contract-obligations.ts");
const obligationsCompiled = ts.transpileModule(fs.readFileSync(obligationsPath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const obligationsModule = new Module(obligationsPath, module);
obligationsModule.filename = obligationsPath;
obligationsModule.paths = module.paths;
obligationsModule._compile(obligationsCompiled, obligationsPath);
const { extractObligationCandidates } = obligationsModule.exports;
const sourcesPath = path.join(root, "lib", "legal-sources.ts");
const sourcesCompiled = ts.transpileModule(fs.readFileSync(sourcesPath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const sourcesModule = new Module(sourcesPath, module);
sourcesModule.filename = sourcesPath;
sourcesModule.paths = module.paths;
sourcesModule._compile(sourcesCompiled, sourcesPath);
const { getLegalReferences, getLegalSourceCoverage } = sourcesModule.exports;
const corpus = JSON.parse(fs.readFileSync(path.join(root, "docs", "evaluation", "analysis-cases.json"), "utf8"));

let passed = 0;
let failed = 0;
function check(name, text, language, expectedId) {
  const findings = analyzeContract(text, language);
  const matched = findings.some((finding) => finding.id === expectedId);
  const bad = expectedId ? !matched : findings.length > 0;
  if (bad) {
    failed += 1;
    console.error(`FAIL ${language.toUpperCase()} ${name}: expected ${expectedId ?? "no findings"}; got ${findings.map((finding) => finding.id).join(", ") || "none"}`);
    return;
  }
  if (findings.some((finding) => finding.priority !== "Review" || !finding.evidence || !finding.title || !finding.explanation || !finding.question)) {
    failed += 1;
    console.error(`FAIL ${language.toUpperCase()} ${name}: incomplete or uncalibrated output fields`);
    return;
  }
  passed += 1;
}

for (const item of corpus.cases) {
  check(item.id, item.en, "en", item.id);
  check(item.id, item.ar, "ar", item.id);
}
for (const item of corpus.negativeCases) {
  check(item.name, item.en, "en", null);
  check(item.name, item.ar, "ar", null);
}

const pageFinding = analyzeContract("[Page 4]\
The scope of work lists the deliverables.", "en")
  .find((finding) => finding.id === "scope");
if (pageFinding?.pageNumber === 4) passed += 1;
else {
  failed += 1;
  console.error("FAIL PDF page marker was not attached to the matching finding");
}
const unpaginatedFinding = analyzeContract("The scope of work lists the deliverables.", "en")
  .find((finding) => finding.id === "scope");
if (unpaginatedFinding?.pageNumber === null) passed += 1;
else {
  failed += 1;
  console.error("FAIL finding without a PDF page marker should not invent a page number");
}
for (const [language, file] of [
  ["en", "freelance_contract_english.txt"],
  ["ar", "freelance_contract_arabic.txt"],
]) {
  const text = fs.readFileSync(path.join(root, "docs", "evaluation", "ground-truth", file), "utf8");
  const actual = analyzeContract(text, language).map((finding) => finding.id);
  const ids = new Set(actual);
  const expected = language === "en"
    ? ["payment-contingent", "scope", "termination", "ownership", "liability", "notices"]
    : ["payment-contingent", "termination", "ownership", "liability", "notices"];
  for (const id of expected) {
    if (ids.has(id)) passed += 1;
    else {
      failed += 1;
      console.error(`FAIL ${language.toUpperCase()} baseline fixture missing ${id}`);
    }
  }
  if (ids.has("disputes")) {
    failed += 1;
    console.error(`FAIL ${language.toUpperCase()} baseline fixture false dispute finding`);
  } else passed += 1;
  const unexpected = actual.filter((id) => !expected.includes(id));
  if (unexpected.length) {
    failed += unexpected.length;
    console.error(`FAIL ${language.toUpperCase()} baseline fixture unexpected findings: ${unexpected.join(", ")}`);
  } else passed += 1;
}

const englishFacts = extractContractFacts("[Page 2]\
Payment: AED 1,250. Payment is due within 30 days by 2026-04-01.", "en");
if (
  englishFacts.some((fact) => fact.category === "amount" && fact.value === "AED 1,250" && fact.pageNumber === 2) &&
  englishFacts.some((fact) => fact.category === "payment-period" && fact.value.endsWith("within 30 days") && fact.pageNumber === 2) &&
  englishFacts.some((fact) => fact.category === "date" && fact.value === "2026-04-01" && fact.pageNumber === 2)
) passed += 1;
else {
  failed += 1;
  console.error("FAIL English amount/date/payment-period extraction or page reference:", JSON.stringify(englishFacts));
}
const arabicFacts = extractContractFacts("[Page 3]\
يلتزم العميل بسداد ٥٠٠٠ جنيه مصري خلال ١٥ يوماً قبل ٣٠/٠٤/٢٠٢٦.", "ar");
if (
  arabicFacts.some((fact) => fact.category === "amount" && fact.pageNumber === 3) &&
  arabicFacts.some((fact) => fact.category === "payment-period" && fact.pageNumber === 3) &&
  arabicFacts.some((fact) => fact.category === "date" && fact.pageNumber === 3)
) passed += 1;
else {
  failed += 1;
  console.error("FAIL Arabic amount/date/payment-period extraction or page reference:", JSON.stringify(arabicFacts));
}

const ocrWarnings = findOcrReviewWarnings([{ pageNumber: 1, text: "إجمالي الأتعاب 24,500 جنيه مصري. يدفع العميل 9650 عند بدء العمل و9650 بعد قبول الملفات النهائية." }]);
if (ocrWarnings.length >= 1 && ocrWarnings.some((warning) => warning.pageNumber === 1 && warning.evidence.includes("9650") && warning.message.includes("has not been corrected"))) passed += 1;
else { failed += 1; console.error("FAIL Arabic repeated payment OCR warning or source evidence:", JSON.stringify(ocrWarnings)); }
const ordinaryPaymentWarnings = findOcrReviewWarnings([{ pageNumber: 2, text: "يدفع العميل 24500 جنيه عند بدء العمل." }]);
if (ordinaryPaymentWarnings.length === 0) passed += 1;
else { failed += 1; console.error("FAIL ordinary Arabic payment was flagged as repeated-number OCR ambiguity"); }

const outlineText = "[Page 2]\n1. Payment terms\nThe Client pays within 30 days.\n[Page 3]\n2. الإنهاء\nيجوز لأي طرف إنهاء الاتفاق.";
const outline = extractContractSections(outlineText);
if (outline.length === 2 && outline[0].title === "1. Payment terms" && outline[0].pageNumber === 2 && outline[0].evidence.includes("within 30 days") && outline[0].startOffset < outline[0].endOffset && outline[1].title === "2. الإنهاء" && outline[1].pageNumber === 3 && outline[1].evidence.includes("يجوز لأي طرف")) passed += 1;
else { failed += 1; console.error("FAIL bilingual contract section extraction, page markers, or offsets:", JSON.stringify(outline)); }

const partyText = "[Page 1]\nClient: Cedar Example LLC\nFreelancer: Noor Example\nThe client shall pay the fee.";
const partyCandidates = extractPartyCandidates(partyText);
if (partyCandidates.length === 2 && partyCandidates[0].roleLabel === "Client" && partyCandidates[0].value === "Cedar Example LLC" && partyCandidates[0].pageNumber === 1 && partyCandidates[0].evidence.includes("Client: Cedar Example LLC") && partyCandidates[1].value === "Noor Example" && partyCandidates[1].pageNumber === 1) passed += 1;
else { failed += 1; console.error("FAIL English party candidates, evidence, or page reference:", JSON.stringify(partyCandidates)); }
const arabicPartyCandidates = extractPartyCandidates("[Page 2]\nالعميل: شركة المثال\nالمستقل: نور المثال");
if (arabicPartyCandidates.length === 2 && arabicPartyCandidates[0].roleLabel === "العميل" && arabicPartyCandidates[0].value === "شركة المثال" && arabicPartyCandidates[1].value === "نور المثال" && arabicPartyCandidates.every((party) => party.pageNumber === 2)) passed += 1;
else { failed += 1; console.error("FAIL Arabic party candidates or page references:", JSON.stringify(arabicPartyCandidates)); }

const englishJurisdictionTerms = extractContractJurisdictionTerms("[Page 6]\nThis Agreement shall be governed by the laws of Egypt.\nThe courts of Cairo shall have exclusive jurisdiction.");
if (englishJurisdictionTerms.length === 2 && englishJurisdictionTerms[0].type === "governing-law" && englishJurisdictionTerms[0].value.includes("Egypt") && englishJurisdictionTerms[0].pageNumber === 6 && englishJurisdictionTerms[1].type === "forum" && englishJurisdictionTerms[1].value.includes("Cairo") && englishJurisdictionTerms.every((term) => term.startOffset < term.endOffset && !term.possibleConflict)) passed += 1;
else { failed += 1; console.error("FAIL English governing law/forum candidates:", JSON.stringify(englishJurisdictionTerms)); }
const arabicJurisdictionTerms = extractContractJurisdictionTerms("[Page 7]\nيخضع هذا العقد لقوانين جمهورية مصر العربية.\nتختص محاكم القاهرة بالفصل في النزاع.");
if (arabicJurisdictionTerms.length === 2 && arabicJurisdictionTerms[0].type === "governing-law" && arabicJurisdictionTerms[0].value.includes("مصر") && arabicJurisdictionTerms[0].pageNumber === 7 && arabicJurisdictionTerms[1].type === "forum" && arabicJurisdictionTerms[1].value.includes("القاهرة")) passed += 1;
else { failed += 1; console.error("FAIL Arabic governing law/forum candidates:", JSON.stringify(arabicJurisdictionTerms)); }

const chatSources = selectContractChatSources("[Page 4]\nThe client will pay the final invoice within thirty days after acceptance of the deliverables.\nThe freelancer owns all pre-existing tools and materials.", "When is the final invoice due?");
if (chatSources.length > 0 && chatSources[0].text.includes("final invoice") && chatSources[0].pageNumber === 4 && chatSources[0].startOffset < chatSources[0].endOffset && chatSources.every((source, index) => source.id === `S${index + 1}`)) passed += 1;
else { failed += 1; console.error("FAIL chat excerpt selection, source IDs, or page metadata:", JSON.stringify(chatSources)); }
const conflictingTerms = extractContractJurisdictionTerms("The agreement is governed by the laws of Egypt.\nThe agreement is governed by the laws of the UAE.\nThe courts of Cairo have jurisdiction.\nThe courts of Dubai have jurisdiction.");
if (conflictingTerms.length === 4 && conflictingTerms.filter((term) => term.type === "governing-law").every((term) => term.possibleConflict) && conflictingTerms.filter((term) => term.type === "forum").every((term) => term.possibleConflict)) passed += 1;
else { failed += 1; console.error("FAIL differing law/forum wording was not flagged for review:", JSON.stringify(conflictingTerms)); }
const obligationEnglishText = "[Page 2]\
The Client shall pay AED 1,250 within 30 days.";
const obligationEnglishFacts = extractContractFacts(obligationEnglishText, "en");
const obligationEnglish = extractObligationCandidates(obligationEnglishText, obligationEnglishFacts);
if (obligationEnglish.length === 1 && obligationEnglish[0].partyRole.toLowerCase() === "the client" && obligationEnglish[0].dutyVerb === "pay" && obligationEnglish[0].pageNumber === 2 && obligationEnglish[0].amountCandidates.includes("AED 1,250") && obligationEnglish[0].timingCandidates.some((value) => value.includes("30 days")) && obligationEnglish[0].evidence.includes("shall pay")) passed += 1;
else { failed += 1; console.error("FAIL English obligation candidate evidence, page, or related facts:", JSON.stringify(obligationEnglish)); }
const obligationArabicText = "[Page 3]\
يلتزم العميل بسداد ٥٠٠٠ جنيه مصري خلال ١٥ يوماً.";
const obligationArabicFacts = extractContractFacts(obligationArabicText, "ar");
const obligationArabic = extractObligationCandidates(obligationArabicText, obligationArabicFacts);
if (obligationArabic.length === 1 && obligationArabic[0].partyRole === "العميل" && obligationArabic[0].dutyVerb === "بسداد" && obligationArabic[0].pageNumber === 3 && obligationArabic[0].amountCandidates.length > 0 && obligationArabic[0].timingCandidates.length > 0 && obligationArabic[0].evidence.includes("يلتزم العميل")) passed += 1;
else { failed += 1; console.error("FAIL Arabic obligation candidate evidence, page, or related facts:", JSON.stringify(obligationArabic)); }

const triggeredEnglishText = "[Page 8]\\nThe Client shall pay the fee within 30 days after receipt of the invoice if the work is accepted.";
const triggeredEnglishFacts = extractContractFacts(triggeredEnglishText, "en");
const triggeredEnglish = extractObligationCandidates(triggeredEnglishText, triggeredEnglishFacts);
if (triggeredEnglish[0]?.triggerCandidates.some((value) => value.toLowerCase().includes("after receipt")) && triggeredEnglish[0]?.conditionCandidates.some((value) => value.toLowerCase().startsWith("if")) && triggeredEnglish[0]?.pageNumber === 8) passed += 1;
else { failed += 1; console.error("FAIL English trigger/condition wording detection:", JSON.stringify(triggeredEnglish)); }
const triggeredArabicText = "[Page 9]\\nيلتزم العميل بسداد الأجر خلال ٣٠ يوماً بعد استلام الفاتورة إذا تم قبول العمل.";
const triggeredArabicFacts = extractContractFacts(triggeredArabicText, "ar");
const triggeredArabic = extractObligationCandidates(triggeredArabicText, triggeredArabicFacts);
if (triggeredArabic[0]?.triggerCandidates.some((value) => value.includes("بعد استلام")) && triggeredArabic[0]?.conditionCandidates.some((value) => value.startsWith("إذا")) && triggeredArabic[0]?.pageNumber === 9) passed += 1;
else { failed += 1; console.error("FAIL Arabic trigger/condition wording detection:", JSON.stringify(triggeredArabic)); }

const citationChecks = [
  ["Egypt privacy", "Egypt", "data-protection", "Articles 4–5", "escc.gov.eg"],
  ["UAE privacy", "United Arab Emirates", "data-protection", "Articles 5–8", "/1972/download"],
  ["Egypt copyright", "Egypt", "ownership", "Article 149", "wipo.int"],
  ["UAE copyright", "United Arab Emirates", "ownership", "Article 9", "/1534/download"],
  ["UAE confidentiality", "United Arab Emirates", "confidentiality", "Article 123", "/4011/download"],
  ["Egypt subcontracting", "Egypt", "subcontracting", "Article 661", "eta.gov.eg"],
  ["Egypt work quality", "Egypt", "warranties", "Articles 648 and 650", "eta.gov.eg"],
];
for (const [name, jurisdiction, findingId, citation, host] of citationChecks) {
  const item = getLegalReferences(jurisdiction, [findingId])[0]?.references[0];
  if (item?.citation === citation && item.url.includes(host) && item.sourceNote && item.checkedOn) passed += 1;
  else {
    failed += 1;
    console.error(`FAIL ${name} citation mapping`);
  }
}
const coverage = getLegalSourceCoverage();
const expectedTopics = [...new Set(corpus.cases.map((item) => item.id))].sort();
const coverageTopics = coverage.map((item) => item.findingId).sort();
if (JSON.stringify(expectedTopics) === JSON.stringify(coverageTopics)) passed += 1;
else {
  failed += 1;
  console.error(`FAIL source coverage registry topics do not match analyzer corpus: ${coverageTopics.join(", ")}`);
}
for (const item of coverage) {
  for (const jurisdiction of ["Egypt", "United Arab Emirates"]) {
    const state = item[jurisdiction];
    const refs = getLegalReferences(jurisdiction, [item.findingId])[0];
    const valid = state === "verified-reference"
      ? refs?.references.length > 0 && refs.unavailableReason === null
      : state === "no-verified-topic-specific-source" && refs?.references.length === 0 && Boolean(refs.unavailableReason);
    if (valid) passed += 1;
    else {
      failed += 1;
      console.error(`FAIL ${jurisdiction} ${item.findingId} missing an explicit, consistent source coverage decision`);
    }
  }
}
if (getLegalReferences("I’m not sure", ["ownership"])[0]?.references.length === 0) passed += 1;
else {
  failed += 1;
  console.error("FAIL unknown jurisdiction should not return law citations");
}

console.log(`Legal analysis rule evaluation: ${passed} passed, ${failed} failed.`);
console.log("Synthetic phrase coverage only; this does not validate legal correctness or OCR accuracy.");
process.exitCode = failed ? 1 : 0;

