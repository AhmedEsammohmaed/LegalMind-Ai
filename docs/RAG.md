# LegalMind retrieval

Contract chat retrieves passages from the current document and separately retrieves legal context for the selected jurisdiction. General chat retrieves legal context when a jurisdiction is selected. OpenRouter generates the answer from the supplied passages. The interface displays cited passages and links.

The first implementation uses local BM25 lexical ranking with Arabic normalization and a small bilingual vocabulary. It requires no vector database or embedding service. It can miss paraphrases and does not establish that a cited law applies. Contract excerpts retain offsets and PDF page markers when available.

## Add legal sources

The built-in corpus consists of curated summaries in `lib/legal-provision-snapshots.ts`. They are not verified statutory text. Add reviewed source passages using a JSON array. Each entry needs these fields:

| Field | Value |
| --- | --- |
| id | Stable identifier using letters, digits, underscores or hyphens |
| citation | Exact law and provision citation |
| url | Official HTTPS source URL |
| jurisdiction | `Egypt` or `United Arab Emirates` |
| kind | `official-excerpt` or `curated-summary` |
| checkedOn | Date of source review in YYYY-MM-DD format |
| caveat | Territorial, version and applicability limits |
| text | Reviewed passage or summary |

Use official-excerpt only for text checked against the official source. Check the applicable version, effective date, amendments and territorial scope before importing. Import only material you have permission to use.

From the project root run

```powershell
npm run rag:import -- path/to/reviewed-passages.json
npm run dev
```

The importer writes overlapping passages to `knowledge/legal-corpus.json`. Importing the same ID replaces that document's previous passages. Review the generated file and rebuild the app after changing the corpus in a deployed environment.

## Use and limits

Choose the jurisdiction in contract review or general chat, then ask a question. Contract citations use S labels and legal citations use L labels. Only cited sources are displayed. Saved conversations currently retain message text and contract sources, but the separate legal source panels are available in the live chat session.

Retrieval and citation display do not independently verify the generated claims. The built-in corpus is small, and no automatic updates or full statute ingestion are configured. Unknown jurisdiction produces no legal passages. A qualified reviewer should verify current law and applicability before using an answer for a legal decision.
