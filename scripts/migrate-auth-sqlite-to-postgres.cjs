const { DatabaseSync } = require("node:sqlite");
const { Pool } = require("pg");
const { existsSync, readFileSync } = require("node:fs");
const path = require("node:path");
const { loadEnvConfig } = require("@next/env");

loadEnvConfig(process.cwd());

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("Set DATABASE_URL in the environment before running this migration.");
  const localPath = path.resolve(process.env.LEGALMIND_DB_PATH || "data/legalmind.sqlite");
  if (!existsSync(localPath)) throw new Error(`Local account database not found at ${localPath}.`);

  const parsedUrl = new URL(databaseUrl);
  const sslMode = parsedUrl.searchParams.get("sslmode");
  parsedUrl.searchParams.delete("sslmode");
  const caPath = process.env.DATABASE_SSL_CA?.trim();
  const ssl = process.env.DATABASE_SSL === "false" && process.env.NODE_ENV !== "production"
    ? false
    : sslMode === "disable" && process.env.NODE_ENV !== "production"
      ? false
      : caPath
        ? { ca: readFileSync(path.resolve(caPath), "utf8"), rejectUnauthorized: true }
        : { rejectUnauthorized: true };
  const pool = new Pool({ connectionString: parsedUrl.toString(), ssl, max: 1, connectionTimeoutMillis: 15_000, keepAlive: true, keepAliveInitialDelayMillis: 10_000 });
  const sqlite = new DatabaseSync(localPath, { readOnly: true });
  const users = sqlite.prepare("SELECT id, email, password_hash, password_salt, created_at FROM users").all();
  const sessions = sqlite.prepare("SELECT token_hash, user_id, expires_at, created_at FROM sessions WHERE expires_at > ?").all(Date.now());
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(`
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
    `);
    const existing = await client.query("SELECT COUNT(*)::int AS count FROM users");
    if (Number(existing.rows[0].count) !== 0) throw new Error("Target PostgreSQL database already contains accounts; migration stopped without changing existing data.");
    for (const user of users) {
      await client.query("INSERT INTO users (id, email, password_hash, password_salt, created_at) VALUES ($1, $2, $3, $4, $5)", [user.id, user.email, user.password_hash, user.password_salt, Number(user.created_at)]);
    }
    for (const session of sessions) {
      await client.query("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ($1, $2, $3, $4)", [session.token_hash, session.user_id, Number(session.expires_at), Number(session.created_at)]);
    }
    await client.query("COMMIT");
    console.log(`Migrated ${users.length} account(s) and ${sessions.length} active session(s).`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    sqlite.close();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Account migration failed.");
  process.exitCode = 1;
});
