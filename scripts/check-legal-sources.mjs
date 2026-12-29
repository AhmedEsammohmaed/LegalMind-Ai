import { readFile } from "node:fs/promises";

const registry = JSON.parse(await readFile("knowledge/legal-source-registry.json", "utf8"));
const corpus = JSON.parse(await readFile("knowledge/legal-corpus.json", "utf8"));
const today = new Date();
const errors = [];
for (const source of registry) {
  if (!source.id || !source.title || !source.issuingAuthority || !source.versionDescription || !source.territorialScope) errors.push(`${source.id || "(missing id)"}: incomplete provenance metadata`);
  if (!["pending-counsel-review", "counsel-reviewed"].includes(source.reviewStatus)) errors.push(`${source.id}: invalid counsel review status`);
  for (const key of ["primaryUrl", "statusUrl"]) {
    try { if (new URL(source[key]).protocol !== "https:") errors.push(`${source.id}: ${key} must use HTTPS`); }
    catch { errors.push(`${source.id}: invalid ${key}`); }
  }
  for (const key of ["checkedOn", "effectiveFrom", "publicationDate"]) {
    const date = new Date(`${source[key]}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(source[key] || "") || Number.isNaN(date.getTime()) || date > today) errors.push(`${source.id}: invalid or future ${key}`);
  }
  const checkedDate = new Date(`${source.checkedOn}T00:00:00Z`);
  if (!Number.isNaN(checkedDate.getTime()) && today.getTime() - checkedDate.getTime() > 180 * 24 * 60 * 60 * 1000) errors.push(`${source.id}: source-status check is older than 180 days`);
}
for (const passage of corpus) {
  if (!registry.some((source) => source.id === passage.sourceId)) errors.push(`${passage.id}: sourceId ${passage.sourceId || "(missing)"} is not registered`);
}
if (errors.length) {
  console.error(`Legal source registry check failed (${errors.length} issue(s))`);
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  const pending = registry.filter((source) => source.reviewStatus === "pending-counsel-review").length;
  console.log(`Legal source registry passed: ${registry.length} sources, ${corpus.length} curated passages.`);
  console.log(`${pending} source(s) remain explicitly pending counsel review.`);
}
