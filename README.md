# LegalMind

LegalMind is a contract review prototype for freelancers, starting with Egypt and the UAE.

## Run locally

Contract reports include bilingual review cards with matched wording, possible commercial impact and suggested discussion steps. Review marks are temporary. The screening uses text patterns and can miss relevant clauses.

Review cards also offer AI clause revisions with an editable comparison, highlighted changes and a Markdown export. Generating a draft requires OpenRouter configuration and explicit consent for the selected text and goal. Drafts remain in the current report session.

The extraction view can compare the reviewed text with a second PDF or DOCX version. Added, removed and unchanged lines are highlighted, and the comparison can be downloaded as Markdown. This is a text diff and does not assess legal meaning.

Review results include a limited obligation and deadline register. Explicit candidate dates can be added to an `.ics` calendar only after the user checks each one against the source. Relative periods remain unresolved; the app does not schedule reminders or calculate dates from unverified triggers.

The extraction view also supports a personal playbook: add preferred terms and phrases, then see exact text matches and source excerpts in the current reviewed text. Playbook rules are stored in the browser only and are not sent with the contract. A missing phrase prompts manual review; it does not mean a contract term is unmet.

The signed-in workspace lets you search and filter saved contracts and report activity. Contract review status can be updated from the workspace; review, draft and negotiation reports can be filtered separately. Saved data remains account-scoped.

Run `npm run evaluate:quality` for the bilingual synthetic screening coverage report. See [evaluation scope and how to add permissioned lawyer-reviewed labels](docs/evaluation/QUALITY.md). The checked-in examples are synthetic and do not establish legal accuracy.

For a scanned fixture, save the `/api/extract` JSON response and run `npm run benchmark:ocr -- <ground-truth.txt> <extract.json> --synthetic-fixture`; add `--arabic` for Arabic normalization and `--require="phrase" --fail-on-missing` to check critical text. See the [OCR evaluation checklist](docs/evaluation/CHECKLIST.md).

Legal chat uses local retrieval over contract passages and curated legal summaries. Each retrieved source links to its primary source and carries provenance, territorial caveats, and an explicit counsel-review state. The current corpus is limited and pending counsel review; source links and citation labels do not prove the answer is correct. See [RAG setup and corpus import](docs/RAG.md) to add reviewed legal excerpts.

Install Node.js 22.13 or newer, open PowerShell in this folder, then run:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. Stop the server with `Ctrl+C`.

## Current document flow

- The frontend accepts PDF and DOCX files up to 20 MB. It lets you choose Arabic, English, or both for OCR.
- `POST /api/extract` validates the file signature and extracts selectable PDF or DOCX text.
- Uploaded documents are processed in server memory and are not written to disk by the extraction endpoint. When the user requests screening, the extracted text is sent to `/api/analyze`.
- PDF processing is limited to 200 pages, and OCR is limited to 10 sparse-text pages per request. OCR confidence is an automated estimate; verify all OCR text against the source. DOCX archives are checked for unsafe expansion. Extracted text is capped at 200,000 characters. PDF responses also include per-page text-layer/OCR provenance and OCR confidence signals. These describe extraction method, not text accuracy.
- Before analysis, users can edit a session-only working copy of extracted text. The original extraction remains available for comparison; analysis and contract chat use the edited copy. The source file is not modified and these edits are not persisted.
- From the extraction view, users can extract a second PDF or DOCX and compare it with the current reviewed text. The comparison is session-only and labels exact text lines as added, removed or unchanged; it does not interpret legal effect.
- OCR runs locally in the app server with Tesseract.js and installed Arabic/English language data.
- `POST /api/analyze` returns conservative, verbatim candidate amounts, dates, and payment periods with source-page references when available; it also runs a transparent bilingual rule screen over extracted text. It flags selected clause topics and returns source wording, a plain-language explanation, and a question to discuss. It does not determine legal risk, interpret the full contract, or verify current law.
- Contract chat and general AI chat use OpenRouter. Configure `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` in `.env.local`; the free router may be rate-limited. Both require provider consent. Contract chat sends selected text passages, not the original file. General chat history is not saved unless the user enables its separate opt-in.
- API request bodies are byte-capped before parsing (21 MiB for multipart uploads including overhead; 512 KiB for analysis JSON). This limits per-request memory use; it is not a substitute for deployment-level rate limiting or concurrency controls.
- The browser holds the current source file, extracted text, reviewed text edits, analysis, and negotiation draft in page memory. Markdown and PDF exports are created in the browser; signed-in users can separately save generated contracts, report metadata/payloads, and chat conversations with storage consent. Account and user-data storage defaults to local SQLite at `data/legalmind.sqlite`; set `DATABASE_URL` for managed PostgreSQL. Passwords are scrypt-hashed and session tokens are stored as hashes. Users can delete their account and account-owned records from the account controls. API responses use `Cache-Control: no-store`; hosting-provider, AI-provider, backup, and network retention depend on deployment configuration. See `docs/security/PRIVACY-AND-DATA-FLOW.md` before changing this flow.
- PDF findings include a source-page reference when the matched text follows an extracted page marker; DOCX findings do not include page numbers. The analyzer uses rule-based matching only. Jurisdiction selection does not change findings; it selects from a small, manually curated source registry for mapped topics. Citations are research leads, not a legal conclusion that a clause is valid, invalid, or breached. Source status and known version limits are shown with each reference; there is no automatic law update or full-text search.
- Run `npm run evaluate:analysis` to check English and Arabic phrase coverage against synthetic positive/negative cases and the two ground-truth fixtures. See `docs/evaluation/ANALYSIS.md` for scope and limits.
- Run `npm run rag:check` to validate legal-source provenance metadata and `npm run evaluate:rag` to measure retrieval recall@4 over bilingual retrieval cases. These cases are pending counsel review and do not establish legal-answer accuracy.
- Synthetic Arabic/English fixtures and a manual OCR checklist are in `docs/evaluation/CHECKLIST.md`. Regenerate fixtures with `python scripts/create_synthetic_contract_fixtures.py` (requires the documented Python packages and Arial fonts).

This is a local development prototype. Do not expose the upload endpoint publicly or use it with confidential contracts until authentication, tenant isolation, rate limits, deployment limits, privacy controls, provider retention terms, and security review are in place.

See [SECURITY.md](SECURITY.md) for the private vulnerability-reporting process.

## Production build

```powershell
npm run build
npm start
```

## Local accounts

- Create and sign in from the account button in the header. Passwords are scrypt-hashed, session tokens are stored only as SHA-256 hashes, and sign-in is limited after repeated attempts.
- The optional Remember me checkbox keeps the browser signed in for 30 days; without it, the session cookie expires when the browser closes and the server session expires after 24 hours.
- Without `DATABASE_URL`, the database is created at `data/legalmind.sqlite` (override with `LEGALMIND_DB_PATH`). The `data/` directory is excluded from Git. With `DATABASE_URL`, account and session data use PostgreSQL.
- The SQLite fallback is for local development on one persistent server. The PostgreSQL adapter is designed for a managed database set through a server-only `DATABASE_URL`. To preserve local users, run `npm run db:migrate-local-accounts` against an empty PostgreSQL database before switching the app to that URL. It migrates account hashes and active sessions. Password reset endpoints are present; configure and verify email delivery before relying on recovery in a deployment. Complete tenant-isolation, recovery, retention, and security reviews before public hosting.
