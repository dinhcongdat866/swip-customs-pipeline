import datasetJson from "../../data/dataset.json";
import accuracyJson from "../../data/eval-accuracy.json";
import holdoutJson from "../../data/eval-holdout.json";
import askbackJson from "../../data/eval-askback.json";

/**
 * Read-only summary of the stored eval runs, for the /eval page and the home
 * page tiles. PURE: it only reshapes the JSON files the eval scripts wrote
 * (`pnpm rag:eval`, `rag:holdout`, `rag:askback`) — no DB, no network — so the
 * numbers on screen are always the numbers in the repo.
 *
 * Scoring matches the scripts: a case is correct when the predicted 4-digit
 * heading equals the heading in the CBP ruling.
 */

interface DatasetRow {
  id: string;
  description: string;
  heading: string;
  sourceUrl: string;
}
interface AccuracyRow {
  expected: string;
  noRag: string;
  noRagConf: number;
  rag: string;
  ragConf: number;
  inShortlist: boolean;
}

const dataset = datasetJson as DatasetRow[];
const accuracy = accuracyJson as unknown as Record<string, AccuracyRow>;
const holdout = holdoutJson as unknown as Record<string, { got: string; conf: number }>;
const askback = askbackJson as unknown as Record<string, { got: string; conf: number; missing: string[] }>;

/** Same threshold the router uses (src/pipeline/route.ts). */
export const AUTO_CLEAR_BAR = 0.85;
/** How many retrieved headings the eval put in the prompt. */
export const SHORTLIST_K = 8;

export interface Ratio {
  hit: number;
  n: number;
  pct: number; // 0–100, one decimal
}
function ratio(hit: number, n: number): Ratio {
  return { hit, n, pct: n === 0 ? 0 : Math.round((hit / n) * 1000) / 10 };
}

export type CaseKind = "fixed" | "broke" | "both_right" | "both_wrong";
export interface EvalCase {
  id: string;
  description: string;
  url: string;
  expected: string;
  noRag: string;
  rag: string;
  ragConf: number;
  kind: CaseKind;
}

const BANDS: { label: string; lo: number; hi: number }[] = [
  { label: "< 0.50", lo: 0, hi: 0.5 },
  { label: "0.50–0.69", lo: 0.5, hi: 0.7 },
  { label: "0.70–0.84", lo: 0.7, hi: AUTO_CLEAR_BAR },
  { label: "0.85–0.94", lo: AUTO_CLEAR_BAR, hi: 0.95 },
  { label: "≥ 0.95", lo: 0.95, hi: 1.01 },
];

export function getEvalSummary() {
  const rows = dataset.filter((r) => accuracy[r.id]).map((r) => ({ ...r, ...accuracy[r.id]! }));
  const n = rows.length;

  const cases: EvalCase[] = rows.map((r) => {
    const before = r.noRag === r.expected;
    const after = r.rag === r.expected;
    const kind: CaseKind = before && after ? "both_right" : !before && after ? "fixed" : before && !after ? "broke" : "both_wrong";
    return { id: r.id, description: r.description, url: r.sourceUrl, expected: r.expected, noRag: r.noRag, rag: r.rag, ragConf: r.ragConf, kind };
  });

  const count = (pred: (r: (typeof rows)[number]) => boolean) => rows.filter(pred).length;
  const correct = (r: (typeof rows)[number]) => r.rag === r.expected;

  // Confidence bands on the with-retrieval run.
  const bands = BANDS.map((b) => {
    const inBand = rows.filter((r) => r.ragConf >= b.lo && r.ragConf < b.hi);
    return { label: b.label, autoClear: b.lo >= AUTO_CLEAR_BAR, ...ratio(inBand.filter(correct).length, inBand.length) };
  });
  const high = rows.filter((r) => r.ragConf >= AUTO_CLEAR_BAR);
  const low = rows.filter((r) => r.ragConf < AUTO_CLEAR_BAR);

  const broke = rows.filter((r) => r.noRag === r.expected && r.rag !== r.expected);
  const misses = rows.filter((r) => !correct(r));

  // Ask-back run: did the model flag missing information, and was it right?
  const asked = dataset.filter((r) => askback[r.id]).map((r) => ({ heading: r.heading, ...askback[r.id]! }));
  const flagged = asked.filter((r) => r.missing.length > 0);
  const unflagged = asked.filter((r) => r.missing.length === 0);

  // Held-out run: the 8 extra prompt rules, scored on the half never used to write them.
  const headingById = new Map(dataset.map((r) => [r.id, r.heading]));
  const heldOutIds = Object.keys(holdout).filter((id) => accuracy[id] && headingById.has(id));

  return {
    n,
    noRetrieval: ratio(count((r) => r.noRag === r.expected), n),
    withRetrieval: ratio(count(correct), n),
    fixed: count((r) => r.noRag !== r.expected && r.rag === r.expected),
    broke: broke.length,
    brokeBelowBar: broke.filter((r) => r.ragConf < AUTO_CLEAR_BAR).length,
    bands,
    high: ratio(high.filter(correct).length, high.length),
    low: ratio(low.filter(correct).length, low.length),
    shortlistRecall: ratio(count((r) => r.inShortlist), n),
    misses: {
      total: misses.length,
      inShortlist: misses.filter((r) => r.inShortlist).length,
      notRetrieved: misses.filter((r) => !r.inShortlist).length,
    },
    askback: {
      n: asked.length,
      flagged: ratio(flagged.filter((r) => r.got === r.heading).length, flagged.length),
      unflagged: ratio(unflagged.filter((r) => r.got === r.heading).length, unflagged.length),
    },
    holdout: {
      before: ratio(heldOutIds.filter((id) => accuracy[id]!.rag === headingById.get(id)).length, heldOutIds.length),
      after: ratio(heldOutIds.filter((id) => holdout[id]!.got === headingById.get(id)).length, heldOutIds.length),
    },
    cases,
  };
}

export type EvalSummary = ReturnType<typeof getEvalSummary>;

/**
 * Results of runs whose per-case output is not stored in the repo. Recorded
 * from the run logs at the time; see the commit history for each experiment.
 */
export const RECORDED = {
  /** `pnpm rag:recall` before / after the knowledge-base enrichment step. */
  recallAt20: { before: 59, after: 70 },
  /** Second model re-checking the auto-clear band. */
  secondOpinion: { before: 88.5, after: 90.2, errors: 10, caught: 2, falseAlarms: 3, shared: 8 },
};
