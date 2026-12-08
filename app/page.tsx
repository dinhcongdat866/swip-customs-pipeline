import Link from "next/link";
import { getEvalSummary } from "@/eval/summary";
import { PipelineFlow } from "./_components/pipeline-flow";

export default function Home() {
  const e = getEvalSummary();

  return (
    <main>
      <section className="hero">
        <p className="eyebrow">Cross-border customs compliance</p>
        <h1>
          Automate what is safe. <em>Escalate what is not.</em> Audit everything.
        </h1>
        <p className="lead">
          A pipeline that turns a messy product title into an HS code, a duty figure and a routing
          decision. Every prompt, model or knowledge-base change is measured against {e.n} real U.S.
          Customs rulings before it ships.
        </p>
        <div className="hero-cta">
          <Link href="/eval" className="btn btn-lg">See the evals</Link>
          <Link href="/classify" className="btn btn-ghost btn-lg">Try it live</Link>
        </div>
      </section>

      <section className="section grid-4" aria-label="Headline numbers">
        <div className="card tile">
          <div className="tile-label">Eval set</div>
          <div className="tile-value">{e.n}</div>
          <div className="tile-foot">real CBP rulings, each with a known correct heading</div>
        </div>
        <div className="card tile">
          <div className="tile-label">First-guess accuracy</div>
          <div className="tile-value">{e.withRetrieval.pct}%</div>
          <div className="tile-foot">not good enough to run unattended — so the product is built around routing</div>
        </div>
        <div className="card tile">
          <div className="tile-label">Accuracy at confidence ≥ 0.85</div>
          <div className="tile-value">{e.high.pct}%</div>
          <div className="tile-foot">vs {e.low.pct}% below the bar — only the confident band clears on its own</div>
        </div>
        <div className="card tile">
          <div className="tile-label">When the model flags missing info</div>
          <div className="tile-value">{Math.round(e.askback.flagged.pct)}%</div>
          <div className="tile-foot">correct, vs {Math.round(e.askback.unflagged.pct)}% otherwise — so those go back to the shipper</div>
        </div>
      </section>

      <section className="section">
        <h2>Four ways out</h2>
        <p className="sub">Every shipment ends in exactly one of these. The router is a small pure function with named thresholds.</p>
        <div className="grid-4">
          <div className="card outcome o-clear">
            <span className="badge badge-cleared">cleared</span>
            <p>Confident and low-risk. Duty and tax are computed and the shipment clears with no human involved.</p>
            <div className="rule">confidence ≥ 0.85 · ≥ 0.95 from $1,000</div>
          </div>
          <div className="card outcome o-review">
            <span className="badge badge-needs_review">needs review</span>
            <p>Uncertain. The workflow pauses; a reviewer picks one of the top three candidates or overrides.</p>
            <div className="rule">below the bar, nothing flagged missing</div>
          </div>
          <div className="card outcome o-ask">
            <span className="badge badge-needs_info">needs info</span>
            <p>The description lacks the detail that decides the code. A person could not do better, so the shipper is asked.</p>
            <div className="rule">below the bar, model listed questions</div>
          </div>
          <div className="card outcome o-block">
            <span className="badge badge-blocked">blocked</span>
            <p>Prohibited or restricted goods. A compliance block wins over any confidence score.</p>
            <div className="rule">hard compliance flag</div>
          </div>
        </div>
      </section>

      <section className="section" id="how-it-works">
        <h2>How it works</h2>
        <p className="sub">Eight steps. Only one of them asks a language model. Click a step.</p>
        <PipelineFlow />
      </section>

      <section className="section">
        <h2>Rules the design does not bend</h2>
        <p className="sub">Built for the cases where the model is wrong, a step is retried, or a data source changes underneath.</p>
        <div className="grid-3">
          <div className="card principle">
            <h3>Money never comes from the model</h3>
            <p>The model proposes a code. Duty and tax are always computed from the tariff table, so a wrong or manipulated answer cannot invent a number.</p>
          </div>
          <div className="card principle">
            <h3>Every step can run twice</h3>
            <p>Each shipment is a durable workflow of retryable steps. A retry means a step may run more than once, so every write is safe to repeat.</p>
          </div>
          <div className="card principle">
            <h3>The sync never deletes on its own</h3>
            <p>New tariff lines and rate changes apply automatically. A code that disappears from the source waits for a person, because it usually means a restructuring.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <h2>Look around</h2>
        <p className="sub">The demo runs on seeded data against a real Postgres database.</p>
        <div className="grid-4">
          <Link href="/eval" className="card link-card">
            <h3>Evals →</h3>
            <p>Accuracy by confidence band, what retrieval fixed and broke, and the experiments that were rejected.</p>
          </Link>
          <Link href="/dashboard" className="card link-card">
            <h3>Dashboard →</h3>
            <p>Every shipment with its code, confidence, duty, tax and status.</p>
          </Link>
          <Link href="/review" className="card link-card">
            <h3>Review queue →</h3>
            <p>The shipments waiting on a person, with the model's top three.</p>
          </Link>
          <Link href="/rules" className="card link-card">
            <h3>Rules sync →</h3>
            <p>What the tariff sync applied by itself and what it parked for review.</p>
          </Link>
        </div>
      </section>

      <p className="muted" style={{ fontSize: 13, marginTop: 40 }}>
        Next.js · TypeScript · Postgres (Supabase) · Drizzle · Inngest · Anthropic API
      </p>
    </main>
  );
}
