# LegalMind AI — Beta Launch & Legal Review Checklist

Before allowing real users to upload confidential contracts, complete every item below:

## Legal & Counsel Sign-Off
- [ ] Qualified Egyptian counsel has reviewed sample generated contracts (Freelance, Service, NDA, Employment, Rental, Commercial, Sale) and screening outputs.
- [ ] Qualified UAE counsel has reviewed sample outputs, including federal vs. emirate/free-zone caveats (e.g., DIFC/ADGM).
- [ ] Terms of Service and Privacy Policy clearly disclose:
  - LegalMind is an assistive tool, not a law firm or legal advice.
  - AI chat sends only consented text/excerpts to OpenRouter (never original PDF/DOCX files).
  - Saved contracts, reports, and chat history are stored only with explicit user opt-in.
  - Exported PDFs must be reviewed by a qualified lawyer before signature.

## Technical & Security Readiness
- [ ] `docs/supabase-rls.sql` executed and verified on Supabase.
- [ ] `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` configured for shared rate limiting.
- [ ] `RESEND_API_KEY` and `EMAIL_FROM` configured for password reset delivery.
- [ ] GitHub Actions (`Verify LegalMind` + `CodeQL`) passing cleanly on `main`.
- [ ] Beta pilot restricted initially to synthetic or non-confidential contracts with feedback collection.

## PDF Export Note
Current PDF export uses a formatted A4 browser print-to-PDF window (`lib/pdf-export.ts`), ensuring clean **Arabic RTL** shaping and **English LTR** pagination with zero native binary dependencies. If one-click binary `.pdf` downloads are later required, add a headless Chromium (Playwright) export endpoint on a supported container/worker host.
