import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const input = process.argv[2];
if (!input) {
  console.error("Usage: npm run rag:import -- path/to/reviewed-passages.json");
  process.exit(1);
}

const destination = resolve("knowledge/legal-corpus.json");
const incoming = JSON.parse(await readFile(resolve(input), "utf8"));
const existing = JSON.parse(await readFile(destination, "utf8"));
if (!Array.isArray(incoming) || !Array.isArray(existing)) throw new Error("Expected JSON arrays.");

let output = existing;
for (const doc of incoming) {
  if (!doc || typeof doc !== "object" ||
      typeof doc.id !== "string" || !/^[a-zA-Z0-9_-]+$/.test(doc.id) ||
      !["Egypt", "United Arab Emirates"].includes(doc.jurisdiction) ||
      !["curated-summary", "official-excerpt"].includes(doc.kind) ||
      !["citation", "url", "checkedOn", "caveat", "text"].every((key) => typeof doc[key] === "string" && doc[key].trim()) ||
      !/^https:\/\//u.test(doc.url) || !/^\d{4}-\d{2}-\d{2}$/u.test(doc.checkedOn)) {
    throw new Error("Each document needs a unique id, jurisdiction, kind, citation, HTTPS URL, checkedOn, caveat and text.");
  }
  const prefix = `${doc.id}#`;
  output = output.filter((entry) => !entry.id.startsWith(prefix));
  const text = doc.text.trim();
  let start = 0;
  let index = 0;
  while (start < text.length) {
    let end = Math.min(start + 1200, text.length);
    if (end < text.length) {
      const boundary = text.lastIndexOf(" ", end);
      if (boundary > start + 700) end = boundary;
    }
    output.push({
      id: `${prefix}${index++}`, citation: doc.citation.trim(), url: doc.url,
      jurisdiction: doc.jurisdiction, kind: doc.kind, checkedOn: doc.checkedOn,
      caveat: doc.caveat.trim(), text: text.slice(start, end).trim(),
      ...(typeof doc.sourceVersion === "string" ? { sourceVersion: doc.sourceVersion } : {}),
      ...(typeof doc.effectiveFrom === "string" ? { effectiveFrom: doc.effectiveFrom } : {}),
      ...(typeof doc.topic === "string" ? { topic: doc.topic } : {}),
      ...(typeof doc.searchTerms === "string" ? { searchTerms: doc.searchTerms } : {}),
    });
    if (end === text.length) break;
    start = Math.max(start + 1, end - 150);
  }
}
await writeFile(destination, JSON.stringify(output, null, 2) + "\n", "utf8");
console.log(`Saved ${output.length} passages to knowledge/legal-corpus.json`);
