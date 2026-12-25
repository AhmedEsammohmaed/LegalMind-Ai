/**
 * Repeatable OCR CER (Character Error Rate) & WER (Word Error Rate) benchmark.
 * Zero external dependencies.
 *
 * Usage:
 *   node scripts/benchmark-ocr.cjs <ground-truth.txt> <ocr-output.txt>
 */
const fs = require("node:fs");

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function normalize(text) {
  return text.replace(/\s+/gu, " ").trim();
}

function computeMetrics(refRaw, hypRaw) {
  const ref = normalize(refRaw);
  const hyp = normalize(hypRaw);
  const refChars = [...ref];
  const hypChars = [...hyp];
  const charDist = levenshtein(refChars, hypChars);
  const cer = refChars.length === 0 ? 0 : charDist / refChars.length;

  const refWords = ref ? ref.split(" ") : [];
  const hypWords = hyp ? hyp.split(" ") : [];
  const wordDist = levenshtein(refWords, hypWords);
  const wer = refWords.length === 0 ? 0 : wordDist / refWords.length;

  return {
    refChars: refChars.length,
    refWords: refWords.length,
    charDist,
    wordDist,
    cer: Number((cer * 100).toFixed(2)),
    wer: Number((wer * 100).toFixed(2)),
  };
}

function main() {
  const [refPath, hypPath] = process.argv.slice(2);
  if (!refPath || !hypPath) {
    console.log("Usage: node scripts/benchmark-ocr.cjs <ground-truth.txt> <ocr-output.txt>");
    process.exit(0);
  }
  const refText = fs.readFileSync(refPath, "utf8");
  const hypText = fs.readFileSync(hypPath, "utf8");
  const metrics = computeMetrics(refText, hypText);
  console.log(JSON.stringify({ refPath, hypPath, ...metrics }, null, 2));
}

main();
