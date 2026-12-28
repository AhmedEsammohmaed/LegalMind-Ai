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

function readDataset() {
  const requestedPath = process.argv[2];
  if (requestedPath) {
    const absolutePath = path.resolve(process.cwd(), requestedPath);
    const dataset = JSON.parse(fs.readFileSync(absolutePath, "utf8"));
    if (!Array.isArray(dataset.cases) || !dataset.metadata || typeof dataset.metadata.reviewStatus !== "string") {
      throw new Error("Dataset needs metadata.reviewStatus and a cases array. See docs/evaluation/quality-dataset.schema.json.");
    }
    if (!["synthetic-unreviewed", "lawyer-reviewed"].includes(dataset.metadata.reviewStatus)) {
      throw new Error("metadata.reviewStatus must be synthetic-unreviewed or lawyer-reviewed.");
    }
    if (dataset.metadata.reviewStatus === "lawyer-reviewed" && (
      typeof dataset.metadata.reviewerRole !== "string" || !dataset.metadata.reviewerRole.trim()
      || typeof dataset.metadata.reviewedAt !== "string"
      || !Array.isArray(dataset.metadata.jurisdictions) || !dataset.metadata.jurisdictions.length
      || typeof dataset.metadata.permissionNote !== "string" || !dataset.metadata.permissionNote.trim()
    )) throw new Error("Lawyer-reviewed datasets must declare reviewerRole, reviewedAt, jurisdictions, and permissionNote.");
    return { ...dataset, inputPath: requestedPath };
  }
  const corpus = JSON.parse(fs.readFileSync(path.join(root, "docs", "evaluation", "analysis-cases.json"), "utf8"));
  const cases = [
    ...corpus.cases.flatMap((item) => [
      { id: `${item.id}-en`, language: "en", text: item.en, expectedFindingIds: [item.id], exhaustive: false },
      { id: `${item.id}-ar`, language: "ar", text: item.ar, expectedFindingIds: [item.id], exhaustive: false },
    ]),
    ...corpus.negativeCases.flatMap((item, index) => [
      { id: `negative-${index + 1}-en`, language: "en", text: item.en, expectedFindingIds: [], exhaustive: true },
      { id: `negative-${index + 1}-ar`, language: "ar", text: item.ar, expectedFindingIds: [], exhaustive: true },
    ]),
  ];
  return { metadata: { reviewStatus: "synthetic-unreviewed", description: corpus.description }, cases, inputPath: "docs/evaluation/analysis-cases.json" };
}

function percent(numerator, denominator) {
  return denominator ? Number(((numerator / denominator) * 100).toFixed(2)) : null;
}

function evaluate(dataset) {
  const perLanguage = {};
  let expectedTargets = 0;
  let matchedTargets = 0;
  let negativeCases = 0;
  let cleanNegativeCases = 0;
  let findings = 0;
  let evidencePresent = 0;
  let spanPresent = 0;
  let validCases = 0;
  const exhaustive = dataset.cases.every((item) => item.exhaustive === true);
  let tp = 0; let fp = 0; let fn = 0;

  for (const item of dataset.cases) {
    if (!item || typeof item.id !== "string" || !["en", "ar"].includes(item.language) || typeof item.text !== "string" || !Array.isArray(item.expectedFindingIds) || item.expectedFindingIds.some((id) => typeof id !== "string")) {
      throw new Error("Each case needs string id/text, language en or ar, and expectedFindingIds string array.");
    }
    validCases += 1;
    const output = analyzeContract(item.text, item.language);
    const predicted = output.map((finding) => finding.id);
    const predictedSet = new Set(predicted);
    const expectedSet = new Set(item.expectedFindingIds);
    const stats = perLanguage[item.language] ??= { cases: 0, targetedCases: 0, targetHits: 0, negativeCases: 0, cleanNegativeCases: 0 };
    stats.cases += 1;
    if (item.expectedFindingIds.length) {
      stats.targetedCases += item.expectedFindingIds.length;
      expectedTargets += item.expectedFindingIds.length;
      for (const id of item.expectedFindingIds) {
        if (predictedSet.has(id)) { matchedTargets += 1; stats.targetHits += 1; }
      }
    } else if (item.exhaustive === true) {
      negativeCases += 1; stats.negativeCases += 1;
      if (predicted.length === 0) { cleanNegativeCases += 1; stats.cleanNegativeCases += 1; }
    }
    if (exhaustive) {
      for (const id of predictedSet) expectedSet.has(id) ? tp += 1 : fp += 1;
      for (const id of expectedSet) if (!predictedSet.has(id)) fn += 1;
    }
    for (const finding of output) {
      findings += 1;
      if (typeof finding.evidence === "string" && finding.evidence.trim() && typeof finding.matchedText === "string" && finding.matchedText.trim()) evidencePresent += 1;
      if (Number.isInteger(finding.startOffset) && Number.isInteger(finding.endOffset) && item.text.slice(finding.startOffset, finding.endOffset) === finding.evidence) spanPresent += 1;
    }
  }

  for (const stats of Object.values(perLanguage)) {
    stats.targetedPositiveRecallPercent = percent(stats.targetHits, stats.targetedCases);
    stats.negativeCaseCleanRatePercent = percent(stats.cleanNegativeCases, stats.negativeCases);
  }

  const report = {
    dataset: dataset.inputPath,
    declaredReviewStatus: dataset.metadata.reviewStatus,
    reviewerRole: dataset.metadata.reviewerRole ?? null,
    reviewedAt: dataset.metadata.reviewedAt ?? null,
    cases: validCases,
    metrics: {
      targetedPositiveRecall: { hits: matchedTargets, expected: expectedTargets, percent: percent(matchedTargets, expectedTargets) },
      negativeCaseCleanRate: { clean: cleanNegativeCases, total: negativeCases, percent: percent(cleanNegativeCases, negativeCases) },
      evidenceFieldsPresent: { complete: evidencePresent, total: findings, percent: percent(evidencePresent, findings) },
      sourceSpanRoundTrip: { valid: spanPresent, total: findings, percent: percent(spanPresent, findings) },
      ...(exhaustive ? { microPrecision: percent(tp, tp + fp), microRecall: percent(tp, tp + fn), microF1: percent(2 * tp, 2 * tp + fp + fn), confusionCounts: { truePositive: tp, falsePositive: fp, falseNegative: fn } } : {}),
    },
    perLanguage,
    limitations: exhaustive
      ? "Metrics describe this supplied dataset only. Lawyer review status is declared in dataset metadata and is not independently verified by this tool."
      : "Labels are not exhaustive, so precision/F1 are intentionally omitted. Target recall and the explicitly negative-case clean rate are coverage signals, not legal accuracy. Synthetic or unreviewed data cannot establish lawyer-reviewed quality.",
  };
  return report;
}

try {
  const report = evaluate(readDataset());
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = [
    report.metrics.targetedPositiveRecall.percent,
    report.metrics.negativeCaseCleanRate.percent,
    report.metrics.evidenceFieldsPresent.percent,
    report.metrics.sourceSpanRoundTrip.percent,
  ].every((metric) => metric === 100) ? 0 : 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : "Evaluation failed.");
  process.exitCode = 1;
}
