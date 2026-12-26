import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

if (process.env.VERCEL !== "1" || process.env.VERCEL_ENV !== "production") {
  process.exit(0);
}

try {
  const connection = new URL(process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL);
  connection.hostname = connection.hostname.replace(/-pooler\./, ".");
  const sql = neon(connection.toString());
  const migration = await readFile(new URL("../drizzle/0005_government_announcements.sql", import.meta.url), "utf8");

  await sql.transaction([
    sql`select week_start from schedules limit 0`,
    sql.query(migration),
    sql`
      insert into government_announcements (date, status)
      select date '2000-01-01', 'closed' where false
      on conflict (date) do update set status = excluded.status
    `,
  ]);
  console.log("Government announcements migration applied and upsert verified.");
} catch (error) {
  const sqlState = /^[A-Z0-9]{5}$/.test(error?.code ?? "") ? error.code : "unavailable";
  console.error(`Government announcements migration failed. SQLSTATE: ${sqlState}`);
  process.exitCode = 1;
}
