import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

try {
  process.loadEnvFile(".env.local");
} catch {
  // .env.local is optional in CI; DATABASE_URL may come from the environment.
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required in .env.local or the environment.");
  process.exit(1);
}

const migrationsDir = path.join(process.cwd(), "db", "migrations");
const sql = postgres(url, { max: 1, prepare: false });

try {
  await sql`
    create table if not exists schema_migrations (
      filename text primary key,
      applied_at timestamptz not null default now()
    )
  `;

  const appliedRows = await sql`select filename from schema_migrations`;
  const applied = new Set(appliedRows.map((row) => String(row.filename)));

  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();

  let appliedCount = 0;
  let skippedCount = 0;

  for (const file of files) {
    if (applied.has(file)) {
      skippedCount += 1;
      continue;
    }
    const contents = await readFile(path.join(migrationsDir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(contents);
      await tx`insert into schema_migrations (filename) values (${file})`;
    });
    appliedCount += 1;
    console.log(`applied ${file}`);
  }

  console.log(`migrations: ${appliedCount} applied, ${skippedCount} skipped`);
} finally {
  await sql.end({ timeout: 5 });
}
