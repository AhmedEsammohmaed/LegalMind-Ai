/**
 * Repeatable OCR CER/WER benchmark. Can read plain text or the JSON returned by
 * POST /api/extract. Percentages describe text similarity, not legal accuracy.
 *
 * Usage:
 *   node scripts/benchmark-ocr.cjs <ground-truth.txt> <ocr-output.txt|extract.json> [--arabic] [--synthetic-fixture] [--require=PHRASE] [--fail-on-missing]
 */
const fs = require("node:fs");

function levenshtein(a, b) {
  const previous = new Uint32Array(b.length + 1);
  const current = new Uint32Array(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) previous[j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous.set(current);
  }
  return previous[b.length];
}

function cleanSyntheticFixture(text) {
  return text
    .replace(/^\[Page\s+\d+\]\s*$/gimu, "")
    .replace(/^(?:نموذج صناعي للاختبار|صفحة ممسوحة ضوئيا للاختبار|نهاية النموذج الصناعي)[^\n]*$/gimu, "")
    .replace(/^(?:SYNTHETIC TEST FIXTURE|SYNTHETIC OCR PAGE|END OF SYNTHETIC SAMPLE|FICTIONAL DEVELOPMENT FIXTURE|FICTIONAL TEST FIXTURE)[^\n]*$/gimu, "");
}

function normalize(text, arabic) {
  let result = text.normalize("NFKC").replace(/\s+/gu, " ").trim();
  if (arabic) {
    result = result.toLocaleLowerCase()
      .replace(/[أإآٱ]/gu, "ا")
      .replace(/ى/gu, "ي")
      .replace(/[\u0640\p{M}]/gu, "");
  }
  return result;
}

function readHypothesis(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  if (!raw.trimStart().startsWith("{")) return { text: raw, extraction: null };
  const parsed = JSON.parse(raw);
  if (typeof parsed.text !== "string") throw new Error("Extraction JSON must contain a string text field.");
  return {
    text: parsed.text,
    extraction: {
      fileType: parsed.fileType ?? null,
      ocrLanguage: parsed.ocrLanguage ?? null,
      ocrPages: parsed.ocrPages ?? [],
      ocrConfidenceSignal: parsed.ocrConfidence ?? null,
      ocrConfidenceIsAccuracy: false,
    },
  };
}

function computeMetrics(refRaw, hypRaw, options) {
  const reference = normalize(options.fixture ? cleanSyntheticFixture(refRaw) : refRaw, options.arabic);
  const hypothesis = normalize(options.fixture ? cleanSyntheticFixture(hypRaw) : hypRaw, options.arabic);
  const refChars = [...reference];
  const hypChars = [...hypothesis];
  const charDist = levenshtein(refChars, hypChars);
  const refWords = reference ? reference.split(" ") : [];
  const hypWords = hypothesis ? hypothesis.split(" ") : [];
  const wordDist = levenshtein(refWords, hypWords);
  const requiredPhrases = options.requiredPhrases.map((phrase) => ({ phrase, found: normalize(hypothesis, options.arabic).includes(normalize(phrase, options.arabic)) }));
  return {
    normalization: { arabic: options.arabic, syntheticFixtureCleanup: options.fixture, whitespace: "collapsed", punctuation: "preserved", arabicDiacritics: options.arabic ? "removed" : "preserved", alefVariants: options.arabic ? "folded" : "preserved" },
    refChars: refChars.length,
    refWords: refWords.length,
    charDist,
    wordDist,
    cer: refChars.length ? Number(((charDist / refChars.length) * 100).toFixed(2)) : null,
    wer: refWords.length ? Number(((wordDist / refWords.length) * 100).toFixed(2)) : null,
    requiredPhrases,
    requiredPhraseCoverage: requiredPhrases.length ? Number((requiredPhrases.filter((item) => item.found).length / requiredPhrases.length * 100).toFixed(2)) : null,
  };
}

function main() {
  const args = process.argv.slice(2);
  const options = {
    arabic: args.includes("--arabic"),
    fixture: args.includes("--synthetic-fixture"),
    failOnMissing: args.includes("--fail-on-missing"),
    requiredPhrases: args.filter((arg) => arg.startsWith("--require=")).map((arg) => arg.slice("--require=".length)),
  };
  const paths = args.filter((arg) => !arg.startsWith("--"));
  const [refPath, hypPath] = paths;
  if (!refPath || !hypPath) {
    console.log("Usage: node scripts/benchmark-ocr.cjs <ground-truth.txt> <ocr-output.txt|extract.json> [--arabic] [--synthetic-fixture] [--require=PHRASE] [--fail-on-missing]");
    process.exitCode = 2;
    return;
  }
  const hypothesis = readHypothesis(hypPath);
  const metrics = computeMetrics(fs.readFileSync(refPath, "utf8"), hypothesis.text, options);
  console.log(JSON.stringify({ refPath, hypPath, extraction: hypothesis.extraction, ...metrics }, null, 2));
  if (options.failOnMissing && metrics.requiredPhrases.some((item) => !item.found)) process.exitCode = 1;
}

try { main(); }
catch (error) {
  console.error(error instanceof Error ? error.message : "OCR benchmark failed.");
  process.exitCode = 1;
}
