import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const PASSWORD_KEY_BYTES = 64;
const SESSION_COOKIE = "legalmind_session";
const DAY_SECONDS = 24 * 60 * 60;

type UserRow = { id: string; email: string; created_at: number | string };
type SessionRow = UserRow & { token_hash: string; expires_at: number | string };
type RateBucket = { count: number; resetAt: number };
type PgResult<T> = { rows: T[] };
type PgPool = { query<T = Record<string, unknown>>(sql: string, values?: unknown[]): Promise<PgResult<T>>; on(event: "error", listener: (error: Error) => void): PgPool };
type PgPoolConstructor = new (options: { connectionString: string; max: number; idleTimeoutMillis: number; connectionTimeoutMillis: number; keepAlive: boolean; keepAliveInitialDelayMillis: number; ssl: false | { rejectUnauthorized: boolean; ca?: string } }) => PgPool;

type AccountGlobal = typeof globalThis & {
  legalMindAuthDb?: DatabaseSync;
  legalMindAuthPg?: PgPool;
  legalMindAuthPgSchema?: Promise<void>;
  legalMindAuthRate?: Map<string, RateBucket>;
};
const globalDb = globalThis as AccountGlobal;

function database() {
  if (globalDb.legalMindAuthDb) return globalDb.legalMindAuthDb;
  const file = resolve(/*turbopackIgnore: true*/ process.env.LEGALMIND_DB_PATH || "data/legalmind.sqlite");
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
  `);
  globalDb.legalMindAuthDb = db;
  return db;
}

function postgresPool(): PgPool | null {
  const rawUrl = process.env.DATABASE_URL?.trim();
  if (!rawUrl) return null;
  if (globalDb.legalMindAuthPg) return globalDb.legalMindAuthPg;
  const parsed = new URL(rawUrl);
  const sslMode = parsed.searchParams.get("sslmode");
  parsed.searchParams.delete("sslmode");
  const caPath = process.env.DATABASE_SSL_CA?.trim()
    || (parsed.hostname.endsWith(".supabase.com") || parsed.hostname.endsWith(".supabase.co")
      ? "certs/supabase-prod-ca-2021.crt"
      : "");
  const ssl = process.env.DATABASE_SSL === "false" && process.env.NODE_ENV !== "production"
    ? false
    : sslMode === "disable" && process.env.NODE_ENV !== "production"
      ? false
      : caPath
        ? { ca: readFileSync(resolve(caPath), "utf8"), rejectUnauthorized: true }
        : { rejectUnauthorized: true };
  const { Pool } = require("pg") as { Pool: PgPoolConstructor };
  const pool = new Pool({
    connectionString: parsed.toString(),
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
    ssl,
  });
  pool.on("error", (error) => {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "unknown";
    console.error(`[auth-db] Idle PostgreSQL connection error (${code}).`);
  });
  globalDb.legalMindAuthPg = pool;
  return pool;
}

async function ensurePostgresSchema(pool: PgPool) {
  if (!globalDb.legalMindAuthPgSchema) {
    globalDb.legalMindAuthPgSchema = pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        created_at BIGINT NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (LOWER(email));
      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at BIGINT NOT NULL,
        created_at BIGINT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
    `).then(() => undefined).catch((error) => {
      globalDb.legalMindAuthPgSchema = undefined;
      throw error;
    });
  }
  await globalDb.legalMindAuthPgSchema;
}

function derivePassword(password: string, salt: string) {
  return new Promise<Buffer>((resolvePassword, reject) => {
    scrypt(password, salt, PASSWORD_KEY_BYTES, (error, key) => error ? reject(error) : resolvePassword(key as Buffer));
  });
}

function tokenDigest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizeEmail(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isValidEmail(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email);
}

export function allowAuthAttempt(key: string) {
  const attempts = globalDb.legalMindAuthRate ??= new Map<string, RateBucket>();
  const now = Date.now();
  if (attempts.size > 2_000) for (const [entry, bucket] of attempts) if (bucket.resetAt <= now) attempts.delete(entry);
  const current = attempts.get(key);
  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (current.count >= 8) return false;
  current.count += 1;
  return true;
}

export function getSqliteDatabase() {
  return database();
}

export function getPostgresPool() {
  return postgresPool();
}

export async function ensureAuthPostgresSchema() {
  const pg = postgresPool();
  if (pg) await ensurePostgresSchema(pg);
  return pg;
}

export async function createAccount(email: string, password: string) {
  const salt = randomBytes(16).toString("hex");
  const passwordHash = (await derivePassword(password, salt)).toString("hex");
  const user = { id: randomUUID(), email, created_at: Date.now() };
  const pg = postgresPool();
  if (pg) {
    await ensurePostgresSchema(pg);
    try {
      await pg.query("INSERT INTO users (id, email, password_hash, password_salt, created_at) VALUES ($1, $2, $3, $4, $5)", [user.id, user.email, passwordHash, salt, user.created_at]);
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "23505") return null;
      throw error;
    }
    return user;
  }
  try {
    database().prepare("INSERT INTO users (id, email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(user.id, user.email, passwordHash, salt, user.created_at);
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) return null;
    throw error;
  }
  return user;
}

export async function verifyAccount(email: string, password: string) {
  const pg = postgresPool();
  let row: (UserRow & { password_hash: string; password_salt: string }) | undefined;
  if (pg) {
    await ensurePostgresSchema(pg);
    const result = await pg.query<UserRow & { password_hash: string; password_salt: string }>("SELECT id, email, password_hash, password_salt, created_at FROM users WHERE LOWER(email) = LOWER($1)", [email]);
    row = result.rows[0];
  } else {
    row = database().prepare("SELECT id, email, password_hash, password_salt, created_at FROM users WHERE email = ? COLLATE NOCASE").get(email) as (UserRow & { password_hash: string; password_salt: string }) | undefined;
  }
  const salt = row?.password_salt ?? "legalmind-dummy-salt-for-timing";
  const actual = await derivePassword(password, salt);
  if (!row) return null;
  const expected = Buffer.from(row.password_hash, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return { id: row.id, email: row.email, created_at: Number(row.created_at) };
}

export async function createSession(userId: string, rememberMe: boolean) {
  const now = Date.now();
  const maxAge = rememberMe ? 30 * DAY_SECONDS : DAY_SECONDS;
  const token = randomBytes(32).toString("base64url");
  const pg = postgresPool();
  if (pg) {
    await ensurePostgresSchema(pg);
    await pg.query("DELETE FROM sessions WHERE expires_at <= $1", [now]);
    await pg.query("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ($1, $2, $3, $4)", [tokenDigest(token), userId, now + maxAge * 1000, now]);
  } else {
    const db = database();
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
    db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .run(tokenDigest(token), userId, now + maxAge * 1000, now);
  }
  return { token, maxAge };
}

export async function getSessionUser(token: string | null) {
  if (!token || token.length > 128) return null;
  const now = Date.now();
  const pg = postgresPool();
  let row: SessionRow | undefined;
  if (pg) {
    await ensurePostgresSchema(pg);
    await pg.query("DELETE FROM sessions WHERE expires_at <= $1", [now]);
    const result = await pg.query<SessionRow>("SELECT u.id, u.email, u.created_at, s.token_hash, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > $2", [tokenDigest(token), now]);
    row = result.rows[0];
  } else {
    const db = database();
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
    row = db.prepare("SELECT u.id, u.email, u.created_at, s.token_hash, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?")
      .get(tokenDigest(token), now) as SessionRow | undefined;
  }
  return row ? { id: row.id, email: row.email, createdAt: Number(row.created_at) } : null;
}

export async function revokeSession(token: string | null) {
  if (!token) return;
  const pg = postgresPool();
  if (pg) {
    await ensurePostgresSchema(pg);
    await pg.query("DELETE FROM sessions WHERE token_hash = $1", [tokenDigest(token)]);
  } else {
    database().prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenDigest(token));
  }
}

/** Deletes a user's account row; dependent sessions and opt-in user data cascade via foreign keys. */
export async function deleteAccount(userId: string): Promise<boolean> {
  const pg = postgresPool();
  if (pg) {
    await ensurePostgresSchema(pg);
    const result = await pg.query<{ id: string }>("DELETE FROM users WHERE id = $1 RETURNING id", [userId]);
    return result.rows.length > 0;
  }
  const result = database().prepare("DELETE FROM users WHERE id = ?").run(userId);
  return Number(result.changes) > 0;
}

export function readSessionToken(request: Request) {
  const cookies = request.headers.get("cookie") ?? "";
  const match = cookies.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]*)`));
  return match?.[1] ?? null;
}

export function sessionCookie(token: string, maxAge?: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const age = maxAge === undefined ? "" : `; Max-Age=${maxAge}`;
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax${age}${secure}`;
}

export function expiredSessionCookie() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function hasSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}
