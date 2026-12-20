const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function loadTsModule(relativePath, mocks = {}) {
  const fullPath = path.resolve(process.cwd(), relativePath);
  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: fullPath,
  });
  const mod = { exports: {} };
  const customRequire = (id) => {
    if (mocks[id]) return mocks[id];
    if (id.startsWith("@/")) {
      const target = id.slice(2) + ".ts";
      if (fs.existsSync(path.resolve(process.cwd(), target))) {
        return loadTsModule(target, mocks);
      }
    }
    return require(id);
  };
  const fn = new Function("require", "module", "exports", outputText);
  fn(customRequire, mod, mod.exports);
  return mod.exports;
}

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    console.error(`FAIL: ${name}`);
    console.error(error);
    process.exitCode = 1;
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    passed += 1;
  } catch (error) {
    console.error(`FAIL: ${name}`);
    console.error(error);
    process.exitCode = 1;
  }
}

(async () => {
  const generator = loadTsModule("lib/contract-generator.ts");
  const legalKb = loadTsModule("lib/legal-kb.ts");
  const rateLimit = loadTsModule("lib/rate-limit.ts");
  const openrouter = loadTsModule("lib/openrouter.ts");

  test("All 7 contract types generate EN and AR documents with clauses and disclaimer", () => {
    assert.equal(generator.CONTRACT_TYPES.length, 7);
    for (const type of generator.CONTRACT_TYPES) {
      for (const language of ["en", "ar"]) {
        const form = generator.createInitialContractForm(type.id, language);
        const doc = generator.generateContractDocument(form);
        assert.ok(doc.clauses.length >= 11, `${type.id}/${language} should have >=11 clauses`);
        assert.ok(doc.plainText.toUpperCase().includes(doc.title.toUpperCase()));
        assert.ok(doc.disclaimer.length > 20);
        assert.ok(doc.missingItems.length > 0, "Empty draft should flag missing items");
      }
    }
  });

  test("Filled Egypt freelance contract clears required missing items and attaches citations", () => {
    const form = {
      ...generator.createInitialContractForm("freelance", "en"),
      partyOneName: "Acme Client LLC",
      partyOneDetails: "Cairo, Egypt, CR 12345",
      partyTwoName: "Tariq Developer",
      partyTwoDetails: "Alexandria, Egypt, tariq@example.com",
      effectiveDate: "2027-01-01",
      duration: "3 months",
      paymentAmount: "5000",
      paymentSchedule: "50% upfront, 50% on delivery",
      responsibilities: "Deliver web application frontend and API integration.",
      terminationNotice: "14 days",
      disputeForum: "Cairo Economic Courts",
    };
    const doc = generator.generateContractDocument(form);
    assert.equal(doc.missingItems.length, 0);
    assert.ok(doc.citations.length > 0, "Egypt freelance contract should include curated references");
  });

  test("Legal KB retrieval returns honest metadata-only entries for EN and AR queries", () => {
    const enMatches = legalKb.retrieveLegalKbContext("termination notice and confidentiality", "United Arab Emirates");
    assert.ok(enMatches.length > 0);
    for (const match of enMatches) {
      assert.equal(match.fullTextRetrieved, false);
      assert.ok(match.url.startsWith("https://"));
    }
    const arMatches = legalKb.retrieveLegalKbContext("شروط الدفع والإنهاء", "Egypt");
    assert.ok(arMatches.length > 0);
    const stats = legalKb.getLegalKbStats();
    assert.ok(stats.egyptCovered > 0 && stats.uaeCovered > 0);
  });

  await testAsync("Rate limiter enforces window limit and isolates keys", async () => {
    const r1 = await rateLimit.checkRateLimit("test-user-a", 2, 60);
    const r2 = await rateLimit.checkRateLimit("test-user-a", 2, 60);
    const r3 = await rateLimit.checkRateLimit("test-user-a", 2, 60);
    const rOther = await rateLimit.checkRateLimit("test-user-b", 2, 60);
    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, false);
    assert.equal(rOther.allowed, true);
  });

  test("OpenRouter fallback model list deduplicates and includes openrouter/free", () => {
    process.env.OPENROUTER_MODEL = "meta-llama/llama-3.3-70b-instruct:free";
    process.env.OPENROUTER_FALLBACK_MODELS = "google/gemma-3-27b-it:free,openrouter/free";
    const models = openrouter.configuredOpenRouterModels();
    assert.equal(models[0], "meta-llama/llama-3.3-70b-instruct:free");
    assert.ok(models.includes("google/gemma-3-27b-it:free"));
    assert.ok(models.includes("openrouter/free"));
    assert.equal(models.length, new Set(models).size);
  });

  if (process.exitCode) {
    console.error(`Platform tests failed (${passed} passed).`);
    process.exit(1);
  }
  console.log(`Platform tests: ${passed} passed, 0 failed.`);
})();
