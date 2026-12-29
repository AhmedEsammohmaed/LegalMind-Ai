const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function loadTs(relativePath, mocks = {}) {
  const fullPath = path.resolve(relativePath);
  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: fullPath,
  });
  const mod = { exports: {} };
  const customRequire = (id) => {
    if (Object.hasOwn(mocks, id)) return mocks[id];
    if (id === "@/lib/legal-corpus") return { LEGAL_CORPUS: JSON.parse(fs.readFileSync("knowledge/legal-corpus.json", "utf8")) };
    if (id === "@/knowledge/legal-source-registry.json") return JSON.parse(fs.readFileSync("knowledge/legal-source-registry.json", "utf8"));
    if (id.startsWith("@/")) return loadTs(`${id.slice(2)}.ts`, mocks);
    return require(id);
  };
  new Function("require", "module", "exports", outputText)(customRequire, mod, mod.exports);
  return mod.exports;
}

const { retrieveLegalPassages } = loadTs("lib/rag-retrieval.ts");
const suite = JSON.parse(fs.readFileSync("knowledge/rag-evaluation.json", "utf8"));
let hits = 0;
const failures = [];
for (const testCase of suite.cases) {
  const found = retrieveLegalPassages(testCase.question, testCase.jurisdiction, 4).map((source) => source.id);
  const passed = testCase.expectedSourceIds.every((id) => found.includes(id));
  if (passed) hits += 1;
  else failures.push({ id: testCase.id, expected: testCase.expectedSourceIds, found });
}
const recallAt4 = hits / suite.cases.length;
console.log(`RAG retrieval evaluation: ${hits}/${suite.cases.length} (${(recallAt4 * 100).toFixed(1)}% recall@4)`);
console.log(`Scope: ${suite.scope}`);
console.log(`Review status: ${suite.reviewStatus}`);
if (failures.length) {
  console.log("Misses:");
  for (const failure of failures) console.log(`- ${failure.id}: expected ${failure.expected.join(", ")}; found ${failure.found.join(", ") || "no passages"}`);
  process.exitCode = 1;
}
