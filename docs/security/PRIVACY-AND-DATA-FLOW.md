# Privacy and data-flow baseline

## Current prototype behavior

This is a local, single-browser prototype. It has no authentication, user accounts, database, organization/tenant model, saved review history, or public-service rate limiting.

1. The selected PDF or DOCX file is sent from the browser to `POST /api/extract`.
2. The extraction handler receives the file in memory. PDF text extraction and OCR run in the app process; OCR language files are staged in a temporary directory and removed in a `finally` cleanup. DOCX text is extracted after archive-size checks.
3. The extraction response, including extracted text, is returned to the browser. The browser sends that text to `POST /api/analyze` when the user starts screening.
4. Analysis results and the original file object URL remain in the current page session. Report and negotiation brief downloads are generated in the browser. The app does not write uploaded files, extracted text, findings, or negotiation notes to its database or local filesystem.
5. All API routes set `Cache-Control: no-store`. The app does not intentionally log document content. These controls do not configure or guarantee the retention behavior of a future hosting provider, reverse proxy, browser download folder, operating system, or network.
6. All API routes read request bodies through explicit byte caps before parsing: uploads are capped at 21 MiB including multipart overhead; analysis and chat JSON are capped at 512 KiB. The uploaded file, extracted text, and chat fields have their own smaller content limits. These per-request limits do not replace edge-level rate limiting or concurrency controls.

Use synthetic or non-confidential documents during development. A successful local build is not approval for a public deployment or a guarantee that external infrastructure retains no request metadata.

## Implemented HTTP baseline

The Next.js app disables its identifying `X-Powered-By` header and emits `nosniff`, frame denial, a restrictive referrer policy, a minimal permissions policy, and same-origin opener policy. A Content Security Policy and HSTS are not enabled here: CSP needs a deployment-aware nonce strategy for Next.js, and HSTS must be configured only on a verified HTTPS origin.

## Required design before accounts or persistence

- Require explicit user consent before storing a document or review. Keep ephemeral processing as the default.
- Select and document an authentication, database, and hosting provider before implementing persistence; record data location, subprocessors, retention, training, backup, and deletion terms.
- Derive the authenticated principal on the server. Never trust a client-supplied user or tenant identifier for authorization.
- Enforce tenant isolation in every query and mutation, with database constraints that include the tenant key. Deny access by default and test cross-tenant reads, writes, exports, and deletes.
- Store the minimum necessary data. Define deletion and retention for source files, extracted text, reports, audit records, backups, and support exports separately.
- Encrypt transport and stored data; isolate keys; rotate credentials; keep secrets outside the repository.
- Audit access and security-relevant actions without recording document bodies, extracted clauses, prompts, or proposed wording in ordinary logs.
- Add request size/time/rate limits, abuse protection, upload content validation, CSRF protections where session cookies are used, and an incident response/restore procedure.
- Enforce rate limits and concurrency budgets at the hosting edge or a shared store before enabling public access; process-local counters are not reliable across instances or restarts.
- Do not send contract text to a third-party AI, OCR, or analytics provider until its retention, training, residency, and contractual terms are verified and disclosed in-product.
- Add a deployment-reviewed CSP, HTTPS/HSTS, redacted observability, dependency checks, security review, and a rollback plan before a public pilot.

## Automated repository checks

GitHub Actions runs CodeQL security-extended analysis for JavaScript and TypeScript on pushes, pull requests, and weekly. Dependabot is configured to propose weekly npm and GitHub Actions updates. Review and merge updates deliberately; automated scanning and dependency alerts do not replace incident response, deployment monitoring, or a security review. Code scanning availability depends on repository visibility and GitHub plan/settings.

## Stage 9 exit evidence still required

Stage 9 is not complete. It requires a selected provider, approved threat model and privacy notice, implemented auth and authorization, tested tenant isolation, verified retention/deletion and backup restore, production rate limits, and a security review. The current prototype does not meet those conditions. It now has local SQLite sign-in, but this does not implement tenant authorization for documents or reviews.
# Optional AI contract chat

The chat is off until a server-side `OPENAI_API_KEY` is configured. Before a user submits a question, the interface requires consent to send relevant excerpts from extracted contract text and the question to OpenAI. The original PDF/DOCX file is not sent to the chat endpoint. The server uses lexical overlap to select excerpts, sends those excerpts to the OpenAI Responses API with response storage disabled, and returns only cited excerpt text and its page/offset metadata. Conversation state is held in the browser and is not persisted by this app. Provider processing remains subject to the account's current OpenAI data controls and terms; do not use confidential contracts until those controls, provider terms, hosting, authentication, and retention policies have been reviewed.

## Local account database

Without `DATABASE_URL`, the local prototype creates `data/legalmind.sqlite` when an account is created or a sign-in is attempted. When a managed `DATABASE_URL` is configured, the same account and session tables are created in PostgreSQL. Both backends store normalized account email, a per-account scrypt password hash and salt, and SHA-256 hashes of random session tokens. Raw passwords and raw session tokens are not stored. The browser session cookie is `HttpOnly` and `SameSite=Lax`; production cookies are marked `Secure`. Remember-me sessions last 30 days; non-remembered server sessions expire after 24 hours and use a browser-session cookie. Authentication attempts are rate-limited in process memory, so this control is not shared across multiple server instances.

The SQLite fallback is intended for local development on one persistent server. Use managed PostgreSQL via the server-only `DATABASE_URL` for hosted account storage; never expose the connection URL to browser code. The migration script copies account password hashes and active sessions into an empty target database and leaves the local database untouched. Neither backend implements email verification, password reset, multi-factor authentication, or tenant authorization for legal documents. Do not expose this as a public account service until account recovery, tenant isolation, cross-instance rate limits, backups, deletion, and an independent security review are implemented.


## 2026-12 Update: OpenRouter fallback, shared rate limiting, and opt-in persistence

- AI Legal Chat (`/api/assistant-chat`) and Contract Chat (`/api/chat`) now use **OpenRouter** (`lib/openrouter.ts`) with optional comma-separated `OPENROUTER_FALLBACK_MODELS` for automatic fallback on rate limits or model errors.
- Chat routes are rate-limited via `lib/rate-limit.ts` (Upstash Redis REST when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured; in-memory fallback for local dev).
- Authenticated accounts now support **opt-in** user-owned storage (`lib/user-data.ts`) in Supabase PostgreSQL (`DATABASE_URL`) or local SQLite: `saved_contracts` (requires `storageConsent: true`), `downloaded_reports`, and `chat_conversations`. Every query scopes strictly to the server-verified `user.id`, and mutations enforce same-origin checks.
- Email verification, password reset, MFA, deployment-reviewed CSP/HSTS, and independent security review remain required before public production hosting.
