import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import headingsJson from "../../data/headings.json";
import { db } from "../db/client.js";
import { embedQuery } from "./embed.js";

// The official heading titles, for display: matching happens on fragments, but
// the classifier prompt should show the real (legal) heading text. Imported (not
// read from disk at runtime) so it is bundled with the deployed function.
const titles = headingsJson as Record<string, string>;

export interface RetrievedCandidate {
  code: string;
  title: string; // official heading title
  score: number; // best fragment's cosine similarity for this code
  matched: string; // which fragment matched — useful for debugging retrieval
}

/**
 * Where the knowledge-base vectors are read from.
 *  - "db"   — the `hs_kb_fragments` table (pgvector). What the pipeline uses;
 *             load it once with `pnpm kb:load`.
 *  - "file" — data/hs-vectors.json held in memory. The original prototype path,
 *             kept so the two can be compared (`pnpm rag:recall file`): both must
 *             return the same headings, since only the storage differs.
 */
export type RetrievalSource = "db" | "file";

/**
 * Given a (dirty) product description, return the top-k HS headings whose
 * fragments are semantically closest. A heading is represented by MANY small
 * fragments (item phrases, everyday words, full title); we score every fragment
 * and keep each code's best hit, so one code can't flood the list and a single
 * item isn't drowned out by its siblings in a long title.
 */
export async function retrieveCandidates(
  productText: string,
  k = 5,
  source: RetrievalSource = process.env.RAG_SOURCE === "file" ? "file" : "db",
): Promise<RetrievedCandidate[]> {
  const query = await embedQuery(productText);
  const best = source === "file" ? bestPerCodeFromFile(query, k) : await bestPerCodeFromDb(query, k);
  return best.map((b) => ({ ...b, title: titles[b.code] ?? b.matched }));
}

type Best = { code: string; score: number; matched: string };

/**
 * Exact search in Postgres. Vectors are unit-normalized, so the inner product
 * IS the cosine similarity; pgvector's `<#>` returns its negative. DISTINCT ON
 * keeps each code's best fragment, the outer query ranks the codes.
 */
async function bestPerCodeFromDb(query: number[], k: number): Promise<Best[]> {
  const q = `[${query.join(",")}]`;
  const rows = await db.execute(sql`
    SELECT code, matched, score FROM (
      SELECT DISTINCT ON (code) code, text AS matched, -(embedding <#> ${q}::vector) AS score
      FROM hs_kb_fragments
      ORDER BY code, embedding <#> ${q}::vector
    ) best
    ORDER BY score DESC, code
    LIMIT ${k}`);
  return (rows as unknown as Best[]).map((r) => ({ code: r.code, matched: r.matched, score: Number(r.score) }));
}

// ── file source (comparison only) ───────────────────────────────────────────
interface KBEntry {
  code: string;
  text: string;
  vector: number[];
}
let kb: KBEntry[] | null = null;
function loadKB(): KBEntry[] {
  if (!kb) kb = JSON.parse(readFileSync("data/hs-vectors.json", "utf8")) as KBEntry[];
  return kb;
}

function bestPerCodeFromFile(query: number[], k: number): Best[] {
  const best = new Map<string, { score: number; matched: string }>();
  for (const e of loadKB()) {
    let score = 0;
    for (let i = 0; i < query.length; i++) score += query[i]! * e.vector[i]!;
    const cur = best.get(e.code);
    if (!cur || score > cur.score) best.set(e.code, { score, matched: e.text });
  }
  return [...best.entries()]
    .map(([code, v]) => ({ code, ...v }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
