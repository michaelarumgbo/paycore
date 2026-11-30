import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
// import { fileURLToPath } from "node:url"; use if node version < 20.11.0
import pg from "pg";

const { Client } = pg;

const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename); use if node version < 20.11.0
const __dirname = import.meta.dirname;

async function runMigrations() {
  if (!process.env.DB_URL) {
    console.error("Error: DB_URL is not set in environment variables.");
    process.exit(1);
  }

  const client = new Client({
    connectionString: process.env.DB_URL,
    ssl:
      process.env.NODE_ENV === "PRODUCTION"
        ? { rejectUnauthorized: false }
        : false,
  });

  try {
    await client.connect();
    console.log("Connected to PostgreSQL.");

    // create tracking table if it does not exists
    await client.query(`
            CREATE TABLE IF NOT EXISTS schema_migrations(
                filename VARCHAR(255) PRIMARY KEY,
                applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `);

    // read and sort all sql migration files
    const migrationsDir = path.join(__dirname, "..", "migrations");
    const files = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    // fetch already applied migrations
    const { rows } = await client.query(
      `SELECT filename FROM schema_migrations`,
    );
    const appliedMigrations = new Set(rows.map((row) => row.filename));

    let newlyAppliedCount = 0;

    for (const file of files) {
      if (appliedMigrations.has(file)) {
        console.log(`Skipping already applied migration: ${file}`);
        continue;
      }

      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, "utf-8");

      console.log(`Applying migration: ${file}...`);

      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (filename) VALUES ($1)",
          [file],
        );
        await client.query("COMMIT");

        console.log(`Successfully applied: ${file}`);
        newlyAppliedCount++;
      } catch (error) {
        await client.query("ROLLBACK");
        console.error(`Failed on migration ${file}. Rolled back.`, error);
        throw error;
      }
    }

    console.log(
      newlyAppliedCount === 0
        ? "Database is up to date. No new migrations applied."
        : `Completed ${newlyAppliedCount} new migration(s).`,
    );
  } catch (error) {
    console.error("Migration process aborted:", error.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

runMigrations();
