import path from "node:path";
import { fileURLToPath } from "node:url";
import { readMigrationFiles } from "drizzle-orm/migrator";
import postgres from "postgres";

/**
 * One-time step for databases whose tables were created with `db:push` before
 * migrations existed. Records `0000_baseline` as already applied so `db:migrate`
 * only runs later migrations. Bring the database in line with `schema.ts` first
 * (`db:migrate-staff-roles`, then `db:push`). Fresh databases skip this and run
 * `db:migrate`. Safe to re-run.
 */
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required");
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = path.join(__dirname, "../../drizzle");

const [baseline] = readMigrationFiles({ migrationsFolder });
if (!baseline) {
  throw new Error(`No migrations found in ${migrationsFolder}`);
}

const sql = postgres(connectionString, { max: 1 });

try {
  await sql.begin(async (tx) => {
    const [{ has_tables }] = await tx`select to_regclass('public.users') is not null as has_tables`;
    if (!has_tables) {
      throw new Error("No application tables found. This is a fresh database: run db:migrate instead.");
    }

    await tx`create schema if not exists drizzle`;
    await tx`
      create table if not exists drizzle.__drizzle_migrations (
        id serial primary key,
        hash text not null,
        created_at bigint
      )
    `;

    const [{ count }] = await tx`select count(*)::int as count from drizzle.__drizzle_migrations`;
    if (count > 0) {
      console.log("Migrations are already tracked on this database, skipping.");
      return;
    }

    await tx`
      insert into drizzle.__drizzle_migrations (hash, created_at)
      values (${baseline.hash}, ${baseline.folderMillis})
    `;
    console.log("Baseline migration recorded as applied. Run db:migrate for later migrations.");
  });
} finally {
  await sql.end();
}
