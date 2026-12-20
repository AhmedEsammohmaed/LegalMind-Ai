-- LegalMind AI — Full-Text Legal Knowledge Base Schema (RAG Ready)
-- Run in Supabase SQL Editor to store verified, dated primary-source excerpts
-- for Egypt and UAE legislation. Never insert unverified AI-generated law text.

CREATE TABLE IF NOT EXISTS public.legal_knowledge_entries (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  jurisdiction TEXT NOT NULL CHECK (jurisdiction IN ('Egypt', 'United Arab Emirates')),
  topic_id TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('ar', 'en')),
  title TEXT NOT NULL,
  article_citation TEXT NOT NULL,
  excerpt_text TEXT NOT NULL,
  official_url TEXT NOT NULL,
  effective_from TEXT,
  checked_on DATE NOT NULL,
  version_status TEXT NOT NULL,
  content_sha256 TEXT NOT NULL,
  reviewed_by_counsel BOOLEAN NOT NULL DEFAULT FALSE,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS legal_kb_jurisdiction_topic_idx
  ON public.legal_knowledge_entries (jurisdiction, topic_id);

CREATE INDEX IF NOT EXISTS legal_kb_fts_idx
  ON public.legal_knowledge_entries
  USING gin (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(article_citation, '') || ' ' || coalesce(excerpt_text, '')));

ALTER TABLE public.legal_knowledge_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.legal_knowledge_entries FROM anon, authenticated;
