import "dotenv/config";
import { readFileSync } from "node:fs";
import { retrieveCandidates, type RetrievalSource } from "../src/rag/retrieve.js";

/**
 * Measure retrieval RECALL@k on the 248 CROSS products: for each product, does
 * the correct HS heading appear in the retrieved top-k? This is the ceiling on
 * how much RAG can help — the model can only pick a code that was retrieved.
 *
 * Local + free (embeddings + cosine, no LLM calls):  pnpm rag:recall
 *
 *   pnpm rag:recall          # Postgres (pgvector) — what the pipeline uses
 *   pnpm rag:recall file     # data/hs-vectors.json in memory — must match
 *   pnpm rag:recall compare  # run both and count queries whose top-20 differ
 */
interface Row {
  description: string;
  heading: string;
}
const data: Row[] = JSON.parse(readFileSync("data/dataset.json", "utf8"));

const mode = process.argv[2] ?? "db";
const source: RetrievalSource = mode === "file" ? "file" : "db";
let differing = 0;

const KS = [5, 10, 20];
const maxK = Math.max(...KS);
const hits: Record<number, number> = Object.fromEntries(KS.map((k) => [k, 0]));
const misses: Row[] = [];

console.log(`measuring recall@k over ${data.length} products (source: ${mode})…`);
for (let i = 0; i < data.length; i++) {
  const row = data[i]!;
  // EXPERIMENT: raw description as the query. normalizeTitle was built for cache
  // keys (sorts words, strips "fluff") — that destroys phrase order, which
  // embeddings use. Baseline with normalized queries: 44.8 / 52.4 / 58.9.
  const candidates = await retrieveCandidates(row.description, maxK, source);
  if (mode === "compare") {
    const fromFile = await retrieveCandidates(row.description, maxK, "file");
    if (fromFile.map((c) => c.code).join() !== candidates.map((c) => c.code).join()) differing++;
  }
  const rank = candidates.findIndex((c) => c.code === row.heading); // 0-based; -1 = not found
  for (const k of KS) if (rank >= 0 && rank < k) hits[k]!++;
  if (rank < 0) misses.push(row);
  if ((i + 1) % 50 === 0) console.log(`  ${i + 1}/${data.length}`);
}

console.log(`\nn = ${data.length}`);
for (const k of KS) console.log(`  recall@${k.toString().padStart(2)}: ${((hits[k]! / data.length) * 100).toFixed(1)}%`);
if (mode === "compare") console.log(`\nqueries whose top-${maxK} differs between db and file: ${differing}`);
console.log(`\nnot retrieved in top-${maxK}: ${misses.length}`);
misses.slice(0, 12).forEach((m) => console.log(`  expected ${m.heading}  —  ${m.description}`));
process.exit(0);
