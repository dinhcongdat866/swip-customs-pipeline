import { getEvalSummary, RECORDED, AUTO_CLEAR_BAR, SHORTLIST_K, type Ratio } from "@/eval/summary";
import { CaseTable } from "./case-table";

export const metadata = { title: "Evals · Customs Pipeline" };

/**
 * The evidence page. Everything here is computed from the result files the
 * eval scripts write into `data/` (see src/eval/summary.ts), except the two
 * figures in RECORDED, whose per-case output is not stored.
 */
export default function EvalPage() {
  const e = getEvalSummary();
  const lowBands = e.bands.filter((b) => !b.autoClear).length;
  const dividerPct = (lowBands / e.bands.length) * 100;
  const missPct = (x: number) => (x / e.misses.total) * 100;

  return (
    <main>
      <h1>Evals</h1>
      <p className="sub">
        {e.n} real U.S. Customs (CBP) rulings, each with a known correct answer. A prediction counts as
        correct when its 4-digit heading matches the ruling. Every change to the prompt, the model or
        the knowledge base is run against this set before and after.
      </p>

      <div className="grid-4">
        <div className="card tile">
          <div className="tile-label">Cases</div>
          <div className="tile-value">{e.n}</div>
          <div className="tile-foot">CBP rulings, each with a known correct heading</div>
        </div>
        <div className="card tile">
          <div className="tile-label">First-guess accuracy</div>
          <div className="tile-value">{e.withRetrieval.pct}%</div>
          <div className="tile-foot">{e.withRetrieval.hit} of {e.n}, with retrieval</div>
        </div>
        <div className="card tile">
          <div className="tile-label">Accuracy at confidence ≥ {AUTO_CLEAR_BAR}</div>
          <div className="tile-value">{e.high.pct}%</div>
          <div className="tile-foot">{e.high.hit} of {e.high.n} cases in the auto-clear band</div>
        </div>
        <div className="card tile">
          <div className="tile-label">Share that reaches the bar</div>
          <div className="tile-value">{Math.round((e.high.n / e.n) * 100)}%</div>
          <div className="tile-foot">{e.high.n} of {e.n}; the rest go to a person or back to the shipper</div>
        </div>
      </div>

      {/* ── 1. confidence ─────────────────────────────────────────────── */}
      <section className="section">
        <h2>Is the confidence score worth trusting?</h2>
        <p className="sub">Accuracy of the first guess, grouped by the confidence the model reported.</p>
        <div className="card">
          <div className="cc" role="img" aria-label={`Accuracy by confidence band: ${e.bands.map((b) => `${b.label} ${b.pct}%`).join(", ")}`}>
            <div className="cc-zones">
              <span style={{ width: `${dividerPct}%` }}>
                <b>Below {AUTO_CLEAR_BAR}</b> — a person or the shipper decides · {e.low.pct}% correct
              </span>
              <span style={{ width: `${100 - dividerPct}%` }}>
                <b>Auto-clear</b> · {e.high.pct}% correct
              </span>
            </div>
            <div className="cc-y" aria-hidden="true">
              <span style={{ top: 0 }}>100%</span>
              <span style={{ top: "50%" }}>50%</span>
              <span style={{ top: "100%" }}>0</span>
            </div>
            <div className="cc-plot">
              <div className="cc-gridline" style={{ top: 0 }} />
              <div className="cc-gridline" style={{ top: "50%" }} />
              <div className="cc-divider" style={{ left: `${dividerPct}%` }} />
              <div className="cc-cols">
                {e.bands.map((b) => (
                  <div key={b.label} className={`cc-col${b.autoClear ? "" : " is-low"}`} tabIndex={0}>
                    <div className="cc-bar" style={{ height: `${b.pct}%` }}>
                      <span className="cc-val">{b.pct}%</span>
                      <span className="tip">
                        Confidence {b.label}
                        <br />
                        {b.hit} of {b.n} correct
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="cc-x">
              {e.bands.map((b) => (
                <div key={b.label}>
                  {b.label}
                  <small>n = {b.n}</small>
                </div>
              ))}
            </div>
            <div className="cc-xtitle">Confidence reported by the model</div>
          </div>
          <p className="takeaway">
            <b>What this decided:</b> accuracy climbs with every band, so confidence is a usable signal. The
            router clears a shipment by itself only from {AUTO_CLEAR_BAR} up, where the model is right{" "}
            {e.high.pct}% of the time; everything below is right only {e.low.pct}% of the time and goes to a
            person.
          </p>
        </div>
      </section>

      {/* ── 2. retrieval ──────────────────────────────────────────────── */}
      <section className="section">
        <h2>Does retrieval help?</h2>
        <p className="sub">
          The same {e.n} cases run twice: once with the model alone, once with a shortlist of the{" "}
          {SHORTLIST_K} most similar tariff headings added to the prompt.
        </p>
        <div className="grid-2">
          <div className="card">
            <h3>First-guess accuracy</h3>
            <p className="card-note">Model alone vs model with the retrieved shortlist.</p>
            <div className="hbars">
              <HBar label="Model alone" r={e.noRetrieval} muted />
              <HBar label="With retrieval" r={e.withRetrieval} />
            </div>
            <div className="delta-row">
              <div className="delta up">
                <b>▲ {e.fixed}</b>
                cases retrieval fixed
              </div>
              <div className="delta down">
                <b>▼ {e.broke}</b>
                cases retrieval broke
              </div>
            </div>
            <p className="takeaway">
              <b>The cost side:</b> {e.brokeBelowBar} of the {e.broke} broken cases came back below the{" "}
              {AUTO_CLEAR_BAR} bar, so they would have gone to a reviewer rather than cleared wrong.
            </p>
          </div>

          <div className="card">
            <h3>Where the remaining misses come from</h3>
            <p className="card-note">
              The {e.misses.total} cases still wrong with retrieval, split by whether the right heading was
              in the shortlist at all.
            </p>
            <div className="seg" role="img" aria-label={`${e.misses.notRetrieved} not retrieved, ${e.misses.inShortlist} retrieved but not chosen`}>
              <div className="s1" style={{ width: `${missPct(e.misses.notRetrieved)}%` }} />
              <div className="s2" style={{ width: `${missPct(e.misses.inShortlist)}%` }} />
            </div>
            <div className="legend">
              <div>
                <i style={{ background: "var(--series-1)" }} />
                <span><b>{e.misses.notRetrieved}</b> never retrieved — the search missed it</span>
              </div>
              <div>
                <i style={{ background: "var(--series-2)" }} />
                <span><b>{e.misses.inShortlist}</b> retrieved, but the model picked another heading</span>
              </div>
            </div>
            <h3 style={{ marginTop: 22 }}>Closing the vocabulary gap</h3>
            <p className="card-note">
              Sellers say “hoodie”; the tariff says “pullovers, knitted or crocheted”. Adding everyday
              words to the knowledge base lifted recall@20.
            </p>
            <div className="hbars">
              <HBar label="Before enrichment" pct={RECORDED.recallAt20.before} muted />
              <HBar label="After enrichment" pct={RECORDED.recallAt20.after} />
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. ask-back + rejected ────────────────────────────────────── */}
      <section className="section">
        <h2>Asking instead of guessing</h2>
        <p className="sub">
          The model may list the questions it would need answered. Before wiring that into the router, the
          flag itself was tested: is the model really worse when it says information is missing?
        </p>
        <div className="card">
          <div className="hbars">
            <HBar label="Flagged missing info" r={e.askback.flagged} muted />
            <HBar label="Nothing flagged" r={e.askback.unflagged} />
          </div>
          <p className="takeaway">
            <b>What this decided:</b> the flag is a real signal. A reviewer looking at the same thin
            description cannot do better than the model, so those shipments go back to the shipper with the
            model's questions.
          </p>
        </div>
      </section>

      <section className="section">
        <h2>Experiments that did not ship</h2>
        <p className="sub">Both looked promising on examples. The numbers said no.</p>
        <div className="grid-2">
          <div className="card">
            <h3>Eight extra prompt rules</h3>
            <p className="card-note">
              Rules written from the mistakes in one half of the set, then scored on the other half
              ({e.holdout.before.n} cases never looked at while writing them).
            </p>
            <div className="hbars">
              <HBar label="Before the rules" r={e.holdout.before} muted />
              <HBar label="With the rules" r={e.holdout.after} />
            </div>
            <div className="verdict">
              <span className="badge badge-blocked">rejected</span>
              No gain on cases the rules had not seen, so they were fitted to the examples.
            </div>
          </div>
          <div className="card">
            <h3>A second model as a checker</h3>
            <p className="card-note">
              A second model re-checked every auto-clear answer; disagreement sent the case to review.
            </p>
            <div className="hbars">
              <HBar label="One model" pct={RECORDED.secondOpinion.before} muted />
              <HBar label="With checker" pct={RECORDED.secondOpinion.after} />
            </div>
            <div className="verdict">
              <span className="badge badge-blocked">not wired in</span>
              Caught {RECORDED.secondOpinion.caught} of {RECORDED.secondOpinion.errors} errors, raised{" "}
              {RECORDED.secondOpinion.falseAlarms} false alarms; both models shared the other{" "}
              {RECORDED.secondOpinion.shared}.
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. cases ──────────────────────────────────────────────────── */}
      <section className="section">
        <h2>Every case</h2>
        <p className="sub">The raw results behind the retrieval comparison. Each ID links to the ruling on the CBP site.</p>
        <div className="card">
          <CaseTable cases={e.cases} />
        </div>
      </section>

      <p className="muted" style={{ fontSize: 13, marginTop: 28, maxWidth: 760 }}>
        A note on sample size: with {e.n} cases, a difference of a few points between two runs is within
        noise. That is why the paired counts (fixed vs broke) are shown next to each percentage. Recall@20
        and the second-model figures are recorded from their runs; everything else on this page is computed
        from the result files in the repository.
      </p>
    </main>
  );
}

/** One horizontal bar on a 0–100% scale, value at the tip. */
function HBar({ label, r, pct, muted }: { label: string; r?: Ratio; pct?: number; muted?: boolean }) {
  const value = r ? r.pct : pct ?? 0;
  return (
    <div className="hbar">
      <div className="hbar-label">{label}</div>
      <div className="hbar-track">
        <div className={`hbar-fill${muted ? " is-muted" : ""}`} style={{ width: `${value}%` }} />
      </div>
      <div className="hbar-val">
        {value}%{r && <small>{r.hit}/{r.n}</small>}
      </div>
    </div>
  );
}
