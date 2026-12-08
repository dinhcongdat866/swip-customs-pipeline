import { retrieveCandidates } from "../rag/retrieve.js";
import { classifierVersion, productText, type ClassifyInput } from "./classify.js";

/**
 * The retrieval step of the pipeline: before the model is asked, find the HS
 * headings closest to the product text and hand them to the classifier as a
 * shortlist. The model still decides — the shortlist is a hint, not a filter.
 *
 * k = 8 and "raw product text as the query" are the exact configuration the
 * eval measured (scripts/eval-accuracy.ts, eval-askback.ts). Change either only
 * with a before/after eval run.
 */
export const SHORTLIST_K = 8;

/** Cache-key version for a classification made WITH the shortlist. */
export const CLASSIFIER_VERSION = classifierVersion(SHORTLIST_K);

/** Give up on retrieval after this long and classify without a shortlist. */
const RETRIEVAL_TIMEOUT_MS = 20_000;

export interface Grounding {
  shortlist: { code: string; title: string; score: number }[];
  /** null when retrieval worked; otherwise why the shortlist is empty. */
  error: string | null;
}

/**
 * Retrieve the shortlist. NEVER throws: retrieval is an aid, so if it fails
 * (database unreachable, embedding model failed to load, timeout) the shipment
 * must still be classified — just without the hint. The failure is returned so
 * the caller can write it to the audit log and keep the ungrounded answer out
 * of the cache. Read-only, so it is safe to run more than once.
 */
export async function retrieveGrounding(input: ClassifyInput): Promise<Grounding> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`retrieval timed out after ${RETRIEVAL_TIMEOUT_MS} ms`)), RETRIEVAL_TIMEOUT_MS);
    });
    const found = await Promise.race([retrieveCandidates(productText(input), SHORTLIST_K), timeout]);
    return {
      shortlist: found.map((c) => ({ code: c.code, title: c.title, score: Math.round(c.score * 1000) / 1000 })),
      error: null,
    };
  } catch (err) {
    return { shortlist: [], error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
}
