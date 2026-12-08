import "dotenv/config";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { db } from "../src/db/client.js";

/**
 * Load the pre-built knowledge-base vectors (data/hs-vectors.json, from
 * `pnpm kb:build`) into Postgres so the deployed pipeline can retrieve from
 * them — the JSON file is too big to ship with the app.
 *
 * Safe to re-run: the table is created only if missing, and every fragment's
 * primary key is a hash of its content, so a second run inserts nothing.
 *
 *   pnpm kb:load
 */
interface KBEntry {
  code: string;
  text: string;
  vector: number[];
}

const kb: KBEntry[] = JSON.parse(readFileSync("data/hs-vectors.json", "utf8"));
const dim = kb[0]!.vector.length;
console.log(`${kb.length} fragments, dim ${dim}`);

// DDL in one transaction so `SET LOCAL lock_timeout` applies to it even through
// the transaction pooler (a plain SET would not survive to the next statement).
await db.transaction(async (tx) => {
  await tx.execute(sql`SET LOCAL lock_timeout = '10s'`);
  await tx.execute(sql`CREATE EXTENSION IF NOT EXISTS vector`);
  await tx.execute(sql`
    CREATE TABLE IF NOT EXISTS hs_kb_fragments (
      id text PRIMARY KEY,
      code text NOT NULL,
      text text NOT NULL,
      embedding vector(${sql.raw(String(dim))}) NOT NULL
    )`);
  await tx.execute(sql`CREATE INDEX IF NOT EXISTS hs_kb_fragments_code_idx ON hs_kb_fragments (code)`);
});

const BATCH = 200;
let inserted = 0;
for (let i = 0; i < kb.length; i += BATCH) {
  const rows = kb.slice(i, i + BATCH).map((e) => {
    const id = createHash("sha256").update(`${e.code}|${e.text}`).digest("hex");
    return sql`(${id}, ${e.code}, ${e.text}, ${`[${e.vector.join(",")}]`}::vector)`;
  });
  const res = await db.execute(sql`
    INSERT INTO hs_kb_fragments (id, code, text, embedding)
    VALUES ${sql.join(rows, sql`, `)}
    ON CONFLICT (id) DO NOTHING`);
  inserted += res.count;
  if ((i / BATCH + 1) % 10 === 0) console.log(`  ${Math.min(i + BATCH, kb.length)}/${kb.length}`);
}

const [{ n }] = (await db.execute(sql`SELECT count(*)::int AS n FROM hs_kb_fragments`)) as unknown as [{ n: number }];
console.log(`inserted ${inserted} new rows — table now holds ${n} fragments`);
process.exit(0);
