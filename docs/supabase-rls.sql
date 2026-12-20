-- LegalMind AI — Supabase Row-Level Security (RLS) Lockdown
-- Run this script once in the Supabase SQL Editor after tables are created.
-- Because LegalMind authenticates users via its own server-side session cookie
-- and connects over server-only DATABASE_URL, enabling RLS with no public
-- policies blocks accidental direct access via the Supabase anon/authenticated
-- Data API while keeping server-side Postgres connections working.

ALTER TABLE IF EXISTS public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.saved_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.downloaded_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.email_verification_tokens ENABLE ROW LEVEL SECURITY;

-- Optional: revoke direct privileges from public/anon/authenticated roles.
REVOKE ALL ON TABLE public.users FROM anon, authenticated;
REVOKE ALL ON TABLE public.sessions FROM anon, authenticated;
REVOKE ALL ON TABLE public.saved_contracts FROM anon, authenticated;
REVOKE ALL ON TABLE public.downloaded_reports FROM anon, authenticated;
REVOKE ALL ON TABLE public.chat_conversations FROM anon, authenticated;
REVOKE ALL ON TABLE public.password_reset_tokens FROM anon, authenticated;
REVOKE ALL ON TABLE public.email_verification_tokens FROM anon, authenticated;
