# LegalMind AI — Staging & Production Deployment Guide

## 1. Hosting Setup (Vercel)
1. Import `AhmedEsammohmaed/LegalMind-Ai` into Vercel.
2. Keep the default Next.js build command (`npm run build`) and Node.js 22+.
3. `vercel.json` configures 60-second max duration for `/api/extract`, `/api/chat`, and `/api/assistant-chat`.

## 2. Required Environment Variables
Set these strictly in Vercel Project Settings (**never** commit `.env.local` to GitHub):

| Variable | Purpose |
| --- | --- |
| `OPENROUTER_API_KEY` | Server-side OpenRouter key (`sk-or-...`) |
| `OPENROUTER_MODEL` | Primary model (e.g., `openrouter/free`) |
| `OPENROUTER_FALLBACK_MODELS` | Comma-separated fallback models tried on 429/404 |
| `DATABASE_URL` | Supabase PostgreSQL connection string (Transaction/Session pooler) |
| `DATABASE_SSL_CA` | `certs/supabase-prod-ca-2021.crt` |
| `APP_URL` | Public origin URL (e.g., `https://staging.legalmind.example`) |
| `UPSTASH_REDIS_REST_URL` | Optional shared rate limiter URL |
| `UPSTASH_REDIS_REST_TOKEN` | Optional shared rate limiter token |
| `RESEND_API_KEY` | Optional password-reset email delivery via Resend |
| `EMAIL_FROM` | Verified sender address (e.g., `noreply@yourdomain.com`) |

## 3. Supabase Security & Backups
1. After the first app request creates tables, run [supabase-rls.sql](supabase-rls.sql) in the Supabase SQL Editor to lock down the Data API.
2. Optionally run [supabase-legal-kb.sql](supabase-legal-kb.sql) when ready to ingest verified official Egypt/UAE statute excerpts for full-text RAG.
3. Enable daily automated backups / PITR in Supabase Project Settings.

## 4. Verification Before Beta Launch
- Confirm `npm run lint`, `npm test`, `npm run evaluate:analysis`, and `npm run build` pass in GitHub Actions (`Verify LegalMind`).
- Smoke-test signup, login, Remember Me, password reset, contract save/edit/delete, PDF print export (EN & AR), PDF/DOCX extraction + OCR, and both AI chats on the staging URL.
- Review [BETA-LAUNCH-CHECKLIST.md](BETA-LAUNCH-CHECKLIST.md) before inviting external users.
