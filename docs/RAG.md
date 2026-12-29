# LegalMind retrieval

Contract chat retrieves passages from the current document and separately retrieves legal context for the selected jurisdiction. General chat retrieves legal context when a jurisdiction is selected. OpenRouter generates the answer from the supplied passages. The interface displays cited passages and links.

The first implementation uses local BM25 lexical ranking with Arabic normalization and a small bilingual vocabulary. It requires no vector database or embedding service. It can miss paraphrases and does not establish that a cited law applies. Contract excerpts retain offsets and PDF page markers when available.

## Add legal sources

`knowledge/legal-source-registry.json` is the provenance register for primary law sources. It records authority, primary and status URLs, issue/effective dates, version notes, territory, status check date and counsel-review state. `knowledge/legal-corpus.json` contains passages linked with `sourceId`. Earlier summaries in `lib/legal-provision-snapshots.ts` remain available as fallback records.

Current records are limited, not a complete law library, and all remain pending counsel review. The Egypt Civil Code's linked text is not a verified current consolidation; the government index lists the code as in force but says the Official Gazette is the authoritative legal publication. The UAE Civil Transactions Law 25/2025 official page states it took effect 1 June 2026. Status dates do not mean that every later amendment or implementing decision has been checked.

Add reviewed source passages using a JSON array. Each entry needs these fields:

| Field | Value |
| --- | --- |
| id | Stable identifier using letters, digits, underscores or hyphens |
| sourceId | ID of a source in `knowledge/legal-source-registry.json` for the same jurisdiction |
| citation | Exact law and provision citation |
| url | Official HTTPS source URL |
| jurisdiction | `Egypt` or `United Arab Emirates` |
| kind | `official-excerpt` or `curated-summary` |
| checkedOn | Date of source review in YYYY-MM-DD format |
| caveat | Territorial, version and applicability limits |
| text | Reviewed passage or summary |

Optional fields include `sourceVersion`, `effectiveFrom`, `topic` and `searchTerms` for version context and retrieval. Add a source registry record first. The importer rejects an unknown or cross-jurisdiction `sourceId`.

Use official-excerpt only for text checked against the official source. Check the applicable version, effective date, amendments and territorial scope before importing. Import only material you have permission to use.

From the project root run

```powershell
npm run rag:import -- path/to/reviewed-passages.json
npm run rag:check
npm run evaluate:rag
npm run dev
```

The importer writes overlapping passages to `knowledge/legal-corpus.json`. Importing the same ID replaces that document's previous passages. Review the generated file and rebuild the app after changing the corpus in a deployed environment.

## Use and limits

Choose the jurisdiction in contract review or general chat, then ask a question. Contract citations use S labels and legal citations use L labels. Retrieved legal resources include source status, caveats, passages, and whether counsel review is pending. Saved conversations retain message text and contract sources; legal references are available in the live chat response.

The chat API rejects answers with citation labels outside the retrieved set. This checks identifiers only and cannot establish that a source supports a claim. The retrieval evaluation reports recall@4 for synthetic bilingual queries; cases are pending counsel review and do not measure legal answer correctness. The corpus is small, and no automatic updates or full statute ingestion are configured. Unknown jurisdiction produces no legal passages. A qualified reviewer should verify current law and applicability before using an answer for a legal decision.
