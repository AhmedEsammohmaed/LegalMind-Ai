import type { LegalPassage } from "@/lib/rag-retrieval";
import importedPassages from "@/knowledge/legal-corpus.json";

/**
 * Add reviewed, licensed or public-domain passages here. Each entry should
 * identify the exact provision, jurisdiction, source URL and review date.
 * The built-in curated summaries are loaded separately.
 */
export const LEGAL_CORPUS: LegalPassage[] = importedPassages as LegalPassage[];
