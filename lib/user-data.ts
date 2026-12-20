import { randomUUID } from "node:crypto";
import { ensureAuthPostgresSchema, getPostgresPool, getSqliteDatabase } from "@/lib/account-auth";

export type SavedContractStatus = "draft" | "needs-review" | "reviewed";
export type ReportType = "review" | "draft" | "negotiation";
export type ConversationMode = "general" | "contract";

export type SavedContractRecord = {
  id: string;
  userId: string;
  title: string;
  contractType: string;
  jurisdiction: string;
  language: "en" | "ar";
  status: SavedContractStatus;
  formData: Record<string, unknown>;
  generatedText: string;
  missingItems: string[];
  sourceCitations: unknown[];
  storageConsent: boolean;
  createdAt: number;
  updatedAt: number;
};

export type SavedContractSummary = Omit<SavedContractRecord, "formData" | "generatedText" | "sourceCitations">;

export type DownloadedReportRecord = {
  id: string;
  userId: string;
  contractId: string | null;
  reportType: ReportType;
  fileName: string;
  jurisdiction: string;
  language: "en" | "ar";
  summary: string;
  payload: Record<string, unknown>;
  createdAt: number;
};

export type ChatMessageRecord = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Array<{ id: string; text: string; pageNumber: number | null; startOffset: number; endOffset: number }>;
  createdAt?: number;
};

export type ConversationRecord = {
  id: string;
  userId: string;
  mode: ConversationMode;
  title: string;
  jurisdiction: string;
  language: "en" | "ar";
  contractRef: string | null;
  messages: ChatMessageRecord[];
  createdAt: number;
  updatedAt: number;
};

export type ConversationSummary = Omit<ConversationRecord, "messages"> & { messageCount: number };

type UserDataGlobal = typeof globalThis & {
  legalMindUserDataPgSchema?: Promise<void>;
  legalMindUserDataSqliteSchema?: boolean;
};

const globalData = globalThis as UserDataGlobal;

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return value !== null && value !== undefined ? (value as T) : fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

async function ensureUserDataSchema() {
  const pg = await ensureAuthPostgresSchema();
  if (pg) {
    if (!globalData.legalMindUserDataPgSchema) {
      globalData.legalMindUserDataPgSchema = pg.query(`
        CREATE TABLE IF NOT EXISTS saved_contracts (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          contract_type TEXT NOT NULL,
          jurisdiction TEXT NOT NULL,
          language TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'draft',
          form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
          generated_text TEXT NOT NULL DEFAULT '',
          missing_items JSONB NOT NULL DEFAULT '[]'::jsonb,
          source_citations JSONB NOT NULL DEFAULT '[]'::jsonb,
          storage_consent BOOLEAN NOT NULL DEFAULT TRUE,
          created_at BIGINT NOT NULL,
          updated_at BIGINT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS saved_contracts_user_updated_idx ON saved_contracts(user_id, updated_at DESC);

        CREATE TABLE IF NOT EXISTS downloaded_reports (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          contract_id TEXT NULL REFERENCES saved_contracts(id) ON DELETE SET NULL,
          report_type TEXT NOT NULL,
          file_name TEXT NOT NULL,
          jurisdiction TEXT NOT NULL,
          language TEXT NOT NULL,
          summary TEXT NOT NULL DEFAULT '',
          payload JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at BIGINT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS downloaded_reports_user_created_idx ON downloaded_reports(user_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS chat_conversations (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          mode TEXT NOT NULL,
          title TEXT NOT NULL,
          jurisdiction TEXT NOT NULL DEFAULT 'Egypt',
          language TEXT NOT NULL DEFAULT 'en',
          contract_ref TEXT NULL,
          messages JSONB NOT NULL DEFAULT '[]'::jsonb,
          created_at BIGINT NOT NULL,
          updated_at BIGINT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS chat_conversations_user_updated_idx ON chat_conversations(user_id, updated_at DESC);
      `).then(() => undefined).catch((error) => {
        globalData.legalMindUserDataPgSchema = undefined;
        throw error;
      });
    }
    await globalData.legalMindUserDataPgSchema;
    return { pg, sqlite: null };
  }

  const sqlite = getSqliteDatabase();
  if (!globalData.legalMindUserDataSqliteSchema) {
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS saved_contracts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        contract_type TEXT NOT NULL,
        jurisdiction TEXT NOT NULL,
        language TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        form_data TEXT NOT NULL DEFAULT '{}',
        generated_text TEXT NOT NULL DEFAULT '',
        missing_items TEXT NOT NULL DEFAULT '[]',
        source_citations TEXT NOT NULL DEFAULT '[]',
        storage_consent INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS saved_contracts_user_updated_idx ON saved_contracts(user_id, updated_at DESC);

      CREATE TABLE IF NOT EXISTS downloaded_reports (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        contract_id TEXT NULL REFERENCES saved_contracts(id) ON DELETE SET NULL,
        report_type TEXT NOT NULL,
        file_name TEXT NOT NULL,
        jurisdiction TEXT NOT NULL,
        language TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        payload TEXT NOT NULL DEFAULT '{}',
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS downloaded_reports_user_created_idx ON downloaded_reports(user_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS chat_conversations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        mode TEXT NOT NULL,
        title TEXT NOT NULL,
        jurisdiction TEXT NOT NULL DEFAULT 'Egypt',
        language TEXT NOT NULL DEFAULT 'en',
        contract_ref TEXT NULL,
        messages TEXT NOT NULL DEFAULT '[]',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS chat_conversations_user_updated_idx ON chat_conversations(user_id, updated_at DESC);
    `);
    globalData.legalMindUserDataSqliteSchema = true;
  }
  return { pg: null, sqlite };
}

export function isCloudDatabaseConfigured() {
  return Boolean(getPostgresPool() || process.env.DATABASE_URL?.trim());
}

function mapContractRow(row: Record<string, unknown>): SavedContractRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    contractType: String(row.contract_type),
    jurisdiction: String(row.jurisdiction),
    language: row.language === "ar" ? "ar" : "en",
    status: row.status === "reviewed" || row.status === "needs-review" ? row.status : "draft",
    formData: parseJson<Record<string, unknown>>(row.form_data, {}),
    generatedText: String(row.generated_text ?? ""),
    missingItems: parseJson<string[]>(row.missing_items, []),
    sourceCitations: parseJson<unknown[]>(row.source_citations, []),
    storageConsent: Boolean(row.storage_consent),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function mapContractSummaryRow(row: Record<string, unknown>): SavedContractSummary {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    contractType: String(row.contract_type),
    jurisdiction: String(row.jurisdiction),
    language: row.language === "ar" ? "ar" : "en",
    status: row.status === "reviewed" || row.status === "needs-review" ? row.status : "draft",
    missingItems: parseJson<string[]>(row.missing_items, []),
    storageConsent: Boolean(row.storage_consent),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export async function listUserContracts(userId: string): Promise<SavedContractSummary[]> {
  const { pg, sqlite } = await ensureUserDataSchema();
  if (pg) {
    const result = await pg.query<Record<string, unknown>>(
      "SELECT id, user_id, title, contract_type, jurisdiction, language, status, missing_items, storage_consent, created_at, updated_at FROM saved_contracts WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 100",
      [userId],
    );
    return result.rows.map(mapContractSummaryRow);
  }
  const rows = sqlite!.prepare(
    "SELECT id, user_id, title, contract_type, jurisdiction, language, status, missing_items, storage_consent, created_at, updated_at FROM saved_contracts WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100",
  ).all(userId) as Record<string, unknown>[];
  return rows.map(mapContractSummaryRow);
}

export async function getUserContract(userId: string, id: string): Promise<SavedContractRecord | null> {
  const { pg, sqlite } = await ensureUserDataSchema();
  if (pg) {
    const result = await pg.query<Record<string, unknown>>(
      "SELECT * FROM saved_contracts WHERE id = $1 AND user_id = $2",
      [id, userId],
    );
    return result.rows[0] ? mapContractRow(result.rows[0]) : null;
  }
  const row = sqlite!.prepare("SELECT * FROM saved_contracts WHERE id = ? AND user_id = ?").get(id, userId) as Record<string, unknown> | undefined;
  return row ? mapContractRow(row) : null;
}

export async function createUserContract(input: {
  userId: string;
  title: string;
  contractType: string;
  jurisdiction: string;
  language: "en" | "ar";
  status: SavedContractStatus;
  formData: Record<string, unknown>;
  generatedText: string;
  missingItems: string[];
  sourceCitations: unknown[];
  storageConsent: boolean;
}): Promise<SavedContractRecord> {
  const { pg, sqlite } = await ensureUserDataSchema();
  const id = randomUUID();
  const now = Date.now();
  if (pg) {
    await pg.query(
      `INSERT INTO saved_contracts (id, user_id, title, contract_type, jurisdiction, language, status, form_data, generated_text, missing_items, source_citations, storage_consent, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10::jsonb, $11::jsonb, $12, $13, $14)`,
      [
        id,
        input.userId,
        input.title,
        input.contractType,
        input.jurisdiction,
        input.language,
        input.status,
        JSON.stringify(input.formData),
        input.generatedText,
        JSON.stringify(input.missingItems),
        JSON.stringify(input.sourceCitations),
        input.storageConsent,
        now,
        now,
      ],
    );
  } else {
    sqlite!.prepare(
      `INSERT INTO saved_contracts (id, user_id, title, contract_type, jurisdiction, language, status, form_data, generated_text, missing_items, source_citations, storage_consent, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      input.userId,
      input.title,
      input.contractType,
      input.jurisdiction,
      input.language,
      input.status,
      JSON.stringify(input.formData),
      input.generatedText,
      JSON.stringify(input.missingItems),
      JSON.stringify(input.sourceCitations),
      input.storageConsent ? 1 : 0,
      now,
      now,
    );
  }
  return { id, ...input, createdAt: now, updatedAt: now };
}

export async function updateUserContract(userId: string, id: string, patch: {
  title?: string;
  contractType?: string;
  jurisdiction?: string;
  language?: "en" | "ar";
  status?: SavedContractStatus;
  formData?: Record<string, unknown>;
  generatedText?: string;
  missingItems?: string[];
  sourceCitations?: unknown[];
}): Promise<SavedContractRecord | null> {
  const existing = await getUserContract(userId, id);
  if (!existing) return null;
  const next = {
    title: patch.title ?? existing.title,
    contractType: patch.contractType ?? existing.contractType,
    jurisdiction: patch.jurisdiction ?? existing.jurisdiction,
    language: patch.language ?? existing.language,
    status: patch.status ?? existing.status,
    formData: patch.formData ?? existing.formData,
    generatedText: patch.generatedText ?? existing.generatedText,
    missingItems: patch.missingItems ?? existing.missingItems,
    sourceCitations: patch.sourceCitations ?? existing.sourceCitations,
    updatedAt: Date.now(),
  };
  const { pg, sqlite } = await ensureUserDataSchema();
  if (pg) {
    await pg.query(
      `UPDATE saved_contracts
       SET title = $1, contract_type = $2, jurisdiction = $3, language = $4, status = $5,
           form_data = $6::jsonb, generated_text = $7, missing_items = $8::jsonb, source_citations = $9::jsonb, updated_at = $10
       WHERE id = $11 AND user_id = $12`,
      [
        next.title,
        next.contractType,
        next.jurisdiction,
        next.language,
        next.status,
        JSON.stringify(next.formData),
        next.generatedText,
        JSON.stringify(next.missingItems),
        JSON.stringify(next.sourceCitations),
        next.updatedAt,
        id,
        userId,
      ],
    );
  } else {
    sqlite!.prepare(
      `UPDATE saved_contracts
       SET title = ?, contract_type = ?, jurisdiction = ?, language = ?, status = ?,
           form_data = ?, generated_text = ?, missing_items = ?, source_citations = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    ).run(
      next.title,
      next.contractType,
      next.jurisdiction,
      next.language,
      next.status,
      JSON.stringify(next.formData),
      next.generatedText,
      JSON.stringify(next.missingItems),
      JSON.stringify(next.sourceCitations),
      next.updatedAt,
      id,
      userId,
    );
  }
  return { ...existing, ...next };
}

export async function deleteUserContract(userId: string, id: string): Promise<boolean> {
  const { pg, sqlite } = await ensureUserDataSchema();
  if (pg) {
    const result = await pg.query<{ id: string }>("DELETE FROM saved_contracts WHERE id = $1 AND user_id = $2 RETURNING id", [id, userId]);
    return result.rows.length > 0;
  }
  const result = sqlite!.prepare("DELETE FROM saved_contracts WHERE id = ? AND user_id = ?").run(id, userId);
  return Number(result.changes) > 0;
}

function mapReportRow(row: Record<string, unknown>): DownloadedReportRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    contractId: row.contract_id ? String(row.contract_id) : null,
    reportType: row.report_type === "draft" || row.report_type === "negotiation" ? row.report_type : "review",
    fileName: String(row.file_name),
    jurisdiction: String(row.jurisdiction),
    language: row.language === "ar" ? "ar" : "en",
    summary: String(row.summary ?? ""),
    payload: parseJson<Record<string, unknown>>(row.payload, {}),
    createdAt: Number(row.created_at),
  };
}

export async function listUserReports(userId: string): Promise<DownloadedReportRecord[]> {
  const { pg, sqlite } = await ensureUserDataSchema();
  if (pg) {
    const result = await pg.query<Record<string, unknown>>(
      "SELECT * FROM downloaded_reports WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100",
      [userId],
    );
    return result.rows.map(mapReportRow);
  }
  const rows = sqlite!.prepare(
    "SELECT * FROM downloaded_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 100",
  ).all(userId) as Record<string, unknown>[];
  return rows.map(mapReportRow);
}

export async function createUserReport(input: {
  userId: string;
  contractId?: string | null;
  reportType: ReportType;
  fileName: string;
  jurisdiction: string;
  language: "en" | "ar";
  summary: string;
  payload: Record<string, unknown>;
}): Promise<DownloadedReportRecord> {
  const { pg, sqlite } = await ensureUserDataSchema();
  const id = randomUUID();
  const now = Date.now();
  const contractId = input.contractId ?? null;
  if (pg) {
    await pg.query(
      `INSERT INTO downloaded_reports (id, user_id, contract_id, report_type, file_name, jurisdiction, language, summary, payload, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)`,
      [id, input.userId, contractId, input.reportType, input.fileName, input.jurisdiction, input.language, input.summary, JSON.stringify(input.payload), now],
    );
  } else {
    sqlite!.prepare(
      `INSERT INTO downloaded_reports (id, user_id, contract_id, report_type, file_name, jurisdiction, language, summary, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, input.userId, contractId, input.reportType, input.fileName, input.jurisdiction, input.language, input.summary, JSON.stringify(input.payload), now);
  }
  return { id, userId: input.userId, contractId, reportType: input.reportType, fileName: input.fileName, jurisdiction: input.jurisdiction, language: input.language, summary: input.summary, payload: input.payload, createdAt: now };
}

export async function deleteUserReport(userId: string, id: string): Promise<boolean> {
  const { pg, sqlite } = await ensureUserDataSchema();
  if (pg) {
    const result = await pg.query<{ id: string }>("DELETE FROM downloaded_reports WHERE id = $1 AND user_id = $2 RETURNING id", [id, userId]);
    return result.rows.length > 0;
  }
  const result = sqlite!.prepare("DELETE FROM downloaded_reports WHERE id = ? AND user_id = ?").run(id, userId);
  return Number(result.changes) > 0;
}

function mapConversationRow(row: Record<string, unknown>): ConversationRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    mode: row.mode === "contract" ? "contract" : "general",
    title: String(row.title),
    jurisdiction: String(row.jurisdiction ?? "Egypt"),
    language: row.language === "ar" ? "ar" : "en",
    contractRef: row.contract_ref ? String(row.contract_ref) : null,
    messages: parseJson<ChatMessageRecord[]>(row.messages, []),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export async function listUserConversations(userId: string, mode?: ConversationMode): Promise<ConversationSummary[]> {
  const { pg, sqlite } = await ensureUserDataSchema();
  let rows: Record<string, unknown>[];
  if (pg) {
    const result = mode
      ? await pg.query<Record<string, unknown>>(
        "SELECT id, user_id, mode, title, jurisdiction, language, contract_ref, messages, created_at, updated_at FROM chat_conversations WHERE user_id = $1 AND mode = $2 ORDER BY updated_at DESC LIMIT 60",
        [userId, mode],
      )
      : await pg.query<Record<string, unknown>>(
        "SELECT id, user_id, mode, title, jurisdiction, language, contract_ref, messages, created_at, updated_at FROM chat_conversations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 60",
        [userId],
      );
    rows = result.rows;
  } else {
    rows = (mode
      ? sqlite!.prepare("SELECT * FROM chat_conversations WHERE user_id = ? AND mode = ? ORDER BY updated_at DESC LIMIT 60").all(userId, mode)
      : sqlite!.prepare("SELECT * FROM chat_conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 60").all(userId)) as Record<string, unknown>[];
  }
  return rows.map((row) => {
    const conv = mapConversationRow(row);
    const { messages, ...rest } = conv;
    return { ...rest, messageCount: messages.length };
  });
}

export async function getUserConversation(userId: string, id: string): Promise<ConversationRecord | null> {
  const { pg, sqlite } = await ensureUserDataSchema();
  if (pg) {
    const result = await pg.query<Record<string, unknown>>("SELECT * FROM chat_conversations WHERE id = $1 AND user_id = $2", [id, userId]);
    return result.rows[0] ? mapConversationRow(result.rows[0]) : null;
  }
  const row = sqlite!.prepare("SELECT * FROM chat_conversations WHERE id = ? AND user_id = ?").get(id, userId) as Record<string, unknown> | undefined;
  return row ? mapConversationRow(row) : null;
}

export async function createUserConversation(input: {
  userId: string;
  mode: ConversationMode;
  title: string;
  jurisdiction: string;
  language: "en" | "ar";
  contractRef?: string | null;
  messages: ChatMessageRecord[];
}): Promise<ConversationRecord> {
  const { pg, sqlite } = await ensureUserDataSchema();
  const id = randomUUID();
  const now = Date.now();
  const contractRef = input.contractRef ?? null;
  if (pg) {
    await pg.query(
      `INSERT INTO chat_conversations (id, user_id, mode, title, jurisdiction, language, contract_ref, messages, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)`,
      [id, input.userId, input.mode, input.title, input.jurisdiction, input.language, contractRef, JSON.stringify(input.messages), now, now],
    );
  } else {
    sqlite!.prepare(
      `INSERT INTO chat_conversations (id, user_id, mode, title, jurisdiction, language, contract_ref, messages, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, input.userId, input.mode, input.title, input.jurisdiction, input.language, contractRef, JSON.stringify(input.messages), now, now);
  }
  return { id, userId: input.userId, mode: input.mode, title: input.title, jurisdiction: input.jurisdiction, language: input.language, contractRef, messages: input.messages, createdAt: now, updatedAt: now };
}

export async function updateUserConversation(userId: string, id: string, patch: {
  title?: string;
  messages?: ChatMessageRecord[];
  language?: "en" | "ar";
}): Promise<ConversationRecord | null> {
  const existing = await getUserConversation(userId, id);
  if (!existing) return null;
  const next = {
    title: patch.title ?? existing.title,
    messages: patch.messages ?? existing.messages,
    language: patch.language ?? existing.language,
    updatedAt: Date.now(),
  };
  const { pg, sqlite } = await ensureUserDataSchema();
  if (pg) {
    await pg.query(
      "UPDATE chat_conversations SET title = $1, messages = $2::jsonb, language = $3, updated_at = $4 WHERE id = $5 AND user_id = $6",
      [next.title, JSON.stringify(next.messages), next.language, next.updatedAt, id, userId],
    );
  } else {
    sqlite!.prepare(
      "UPDATE chat_conversations SET title = ?, messages = ?, language = ?, updated_at = ? WHERE id = ? AND user_id = ?",
    ).run(next.title, JSON.stringify(next.messages), next.language, next.updatedAt, id, userId);
  }
  return { ...existing, ...next };
}

export async function deleteUserConversation(userId: string, id: string): Promise<boolean> {
  const { pg, sqlite } = await ensureUserDataSchema();
  if (pg) {
    const result = await pg.query<{ id: string }>("DELETE FROM chat_conversations WHERE id = $1 AND user_id = $2 RETURNING id", [id, userId]);
    return result.rows.length > 0;
  }
  const result = sqlite!.prepare("DELETE FROM chat_conversations WHERE id = ? AND user_id = ?").run(id, userId);
  return Number(result.changes) > 0;
}
