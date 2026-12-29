# Privacy and data-flow baseline

## Current application behavior

- PDF and DOCX files are sent to `POST /api/extract` for in-memory text extraction and optional local OCR. The route does not intentionally save the upload. The extracted text is returned to the browser and held by the current workspace.
- Contract analysis sends extracted text to the app server only when the user starts analysis. Contract chat requires provider consent and sends ranked excerpts plus the question to the configured OpenRouter model. General chat requires provider consent and sends the message and a bounded recent chat history. The original file is not sent to the chat provider.
- Generated files are downloaded in the browser. Saving a contract or report is a separate action while signed in. General chat history is not saved unless its save-history checkbox is enabled; contract chat history has a separate opt-in.
- User data is stored in local SQLite unless `DATABASE_URL` configures PostgreSQL. Users can delete individual saved items and can request immediate deletion of their account row, cascading sessions, saved contracts, reports, conversations, and recovery tokens through their foreign-key relationships.
- The app uses `Cache-Control: no-store` on API responses and does not intentionally log contract bodies. This does not control logs or backups held by the host, database provider, network, browser, or AI provider.
- Explicit consent is not a substitute for checking provider retention, training, region, and contractual settings. Do not submit confidential client material until the exact deployment and provider terms are reviewed.

## Implemented controls

- Request byte limits, per-route limits, same-origin checks on account mutations, account-scoped user-data queries, hashed session tokens, scrypt password hashes, HTTP-only SameSite cookies, and production Secure cookies.
- Conversation history storage is off by default for both chat modes. The account delete endpoint revokes sessions by cascading through the user row and removes account-owned records.
- Source links include provenance and territorial caveats. The current legal passages are marked `pending-counsel-review`; retrieval and citation-label matching do not establish that an answer is legally correct or that a source applies.
- GitHub Actions CodeQL and Dependabot are configured. They do not replace an independent security review or deployment-level controls.

## Deployment work still required

- Review the threat model, authorization and tenant isolation, account recovery, CSRF behavior, provider terms, data residency, retention, backup deletion, and incident response for the selected host and database.
- Confirm TLS, edge-level rate limits and concurrency budgets, deployment-aware CSP/HSTS, monitoring without sensitive content, backup restoration, and access controls.
- Obtain qualified counsel review of the source library and of privacy/terms language for the markets where the app will operate.
- Review legal passages and evaluation cases with local lawyers before representing the legal material or test set as lawyer-verified.

## Legal source and evaluation status

`knowledge/legal-source-registry.json` records authority, primary URL, status URL, version description, territory, check date, and review status. Egypt Civil Code status is listed by a government index, but the linked full text is not a verified current consolidation and the Official Gazette remains the authoritative publication. The UAE 2025 Civil Transactions Law page states its 1 June 2026 effective date. Both entries remain pending counsel review. The data-protection entries require review of applicable regulations and exceptions.

`knowledge/rag-evaluation.json` measures source retrieval relevance only. It does not measure legal-answer correctness. Its cases are marked pending counsel review and should not be used as a claim of legal validation.
