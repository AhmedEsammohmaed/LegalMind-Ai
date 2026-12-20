import { createHash, randomBytes, scrypt } from "node:crypto";
import { ensureAuthPostgresSchema, getSqliteDatabase } from "@/lib/account-auth";

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour
const PASSWORD_KEY_BYTES = 64;

type GlobalWithRecovery = typeof globalThis & {
  legalMindRecoveryPgSchema?: Promise<void>;
  legalMindRecoverySqliteSchema?: boolean;
};

const globalRecovery = globalThis as GlobalWithRecovery;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function derivePassword(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, PASSWORD_KEY_BYTES, (error, key) => (error ? reject(error) : resolve(key as Buffer)));
  });
}

async function ensureRecoverySchema() {
  const pg = await ensureAuthPostgresSchema();
  if (pg) {
    if (!globalRecovery.legalMindRecoveryPgSchema) {
      globalRecovery.legalMindRecoveryPgSchema = pg.query(`
        CREATE TABLE IF NOT EXISTS password_reset_tokens (
          token_hash TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at BIGINT NOT NULL,
          used_at BIGINT NULL,
          created_at BIGINT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS password_reset_tokens_user_idx ON password_reset_tokens(user_id);

        CREATE TABLE IF NOT EXISTS email_verification_tokens (
          token_hash TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at BIGINT NOT NULL,
          verified_at BIGINT NULL,
          created_at BIGINT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS email_verification_tokens_user_idx ON email_verification_tokens(user_id);
      `).then(() => undefined).catch((error) => {
        globalRecovery.legalMindRecoveryPgSchema = undefined;
        throw error;
      });
    }
    await globalRecovery.legalMindRecoveryPgSchema;
    return { pg, sqlite: null };
  }

  const sqlite = getSqliteDatabase();
  if (!globalRecovery.legalMindRecoverySqliteSchema) {
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL,
        used_at INTEGER NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS password_reset_tokens_user_idx ON password_reset_tokens(user_id);

      CREATE TABLE IF NOT EXISTS email_verification_tokens (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL,
        verified_at INTEGER NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS email_verification_tokens_user_idx ON email_verification_tokens(user_id);
    `);
    globalRecovery.legalMindRecoverySqliteSchema = true;
  }
  return { pg: null, sqlite };
}

export async function createPasswordResetToken(email: string): Promise<{ token: string; userId: string } | null> {
  const { pg, sqlite } = await ensureRecoverySchema();
  const normalized = email.trim().toLowerCase();
  const now = Date.now();
  let userId: string | null = null;

  if (pg) {
    const userResult = await pg.query<{ id: string }>("SELECT id FROM users WHERE LOWER(email) = LOWER($1)", [normalized]);
    userId = userResult.rows[0]?.id ?? null;
    if (!userId) return null;
    const token = randomBytes(32).toString("base64url");
    await pg.query("DELETE FROM password_reset_tokens WHERE expires_at <= $1 OR user_id = $2", [now, userId]);
    await pg.query(
      "INSERT INTO password_reset_tokens (token_hash, user_id, expires_at, created_at) VALUES ($1, $2, $3, $4)",
      [hashToken(token), userId, now + RESET_TTL_MS, now],
    );
    return { token, userId };
  }

  const row = sqlite!.prepare("SELECT id FROM users WHERE email = ? COLLATE NOCASE").get(normalized) as { id: string } | undefined;
  userId = row?.id ?? null;
  if (!userId) return null;
  const token = randomBytes(32).toString("base64url");
  sqlite!.prepare("DELETE FROM password_reset_tokens WHERE expires_at <= ? OR user_id = ?").run(now, userId);
  sqlite!.prepare("INSERT INTO password_reset_tokens (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .run(hashToken(token), userId, now + RESET_TTL_MS, now);
  return { token, userId };
}

export async function consumePasswordResetToken(token: string, newPassword: string): Promise<boolean> {
  if (!token || token.length < 20 || token.length > 128) return false;
  const { pg, sqlite } = await ensureRecoverySchema();
  const digest = hashToken(token);
  const now = Date.now();
  const salt = randomBytes(16).toString("hex");
  const passwordHash = (await derivePassword(newPassword, salt)).toString("hex");

  if (pg) {
    const tokenResult = await pg.query<{ user_id: string }>(
      "SELECT user_id FROM password_reset_tokens WHERE token_hash = $1 AND used_at IS NULL AND expires_at > $2",
      [digest, now],
    );
    const userId = tokenResult.rows[0]?.user_id;
    if (!userId) return false;
    await pg.query("UPDATE users SET password_hash = $1, password_salt = $2 WHERE id = $3", [passwordHash, salt, userId]);
    await pg.query("UPDATE password_reset_tokens SET used_at = $1 WHERE token_hash = $2", [now, digest]);
    await pg.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
    return true;
  }

  const row = sqlite!.prepare(
    "SELECT user_id FROM password_reset_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?",
  ).get(digest, now) as { user_id: string } | undefined;
  if (!row?.user_id) return false;
  sqlite!.prepare("UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?").run(passwordHash, salt, row.user_id);
  sqlite!.prepare("UPDATE password_reset_tokens SET used_at = ? WHERE token_hash = ?").run(now, digest);
  sqlite!.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.user_id);
  return true;
}

export async function sendResetEmailIfConfigured(to: string, resetUrl: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) return false;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "LegalMind — Password reset request",
      html: `<p>We received a request to reset your LegalMind password.</p><p><a href="${resetUrl}">Reset password</a> (expires in 1 hour).</p><p>If you did not request this, you can safely ignore this email.</p>`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  return response.ok;
}
