"use client";

import { useState, type ReactNode } from "react";

interface Step {
  title: string;
  one: string;
  what: string;
  example: ReactNode;
  kind: "ai" | "deterministic" | "human";
}

const KIND_LABEL: Record<Step["kind"], { text: string; badge: string }> = {
  ai: { text: "AI", badge: "needs_info" },
  deterministic: { text: "deterministic", badge: "neutral" },
  human: { text: "human", badge: "needs_review" },
};

const STEPS: Step[] = [
  {
    title: "Ingest",
    one: "A shipment arrives",
    kind: "deterministic",
    what: "A shipment comes in through the JSON API or a CSV upload — one product or a batch of thousands. Both doors lead to the same pipeline. Each item is saved, then a durable workflow is started for it.",
    example: <><span className="mono">"Cute Cat Hoodie Soft Warm XL Gift"</span>, $120, made in CN, shipping to JP.</>,
  },
  {
    title: "Normalize",
    one: "Clean the title",
    kind: "deterministic",
    what: "Product titles are full of marketing words. Simple rules strip them down to a stable form. This is deliberately not AI: the result is a cache key, and a key has to come out the same every time. Identical products collapse to one key, so earlier work is reused.",
    example: <><span className="mono">"Cute Cat Hoodie Soft Warm XL Gift"</span> → <span className="mono">"cat cotton hoodie xl"</span></>,
  },
  {
    title: "Retrieve",
    one: "Find likely headings",
    kind: "deterministic",
    what: "Before the model is asked, the product text is turned into a vector by a small embedding model running inside the app, and compared with about 9,000 fragments of the official tariff headings stored in Postgres (pgvector). The eight closest headings become a shortlist. If retrieval fails, the shipment is still classified without it, and the audit log says so.",
    example: <><span className="mono">"knitted pullover hoodie"</span> → <span className="mono">6110</span> Jerseys, pullovers… · <span className="mono">6104</span> · <span className="mono">6117</span> · five more</>,
  },
  {
    title: "Classify",
    one: "The model proposes",
    kind: "ai",
    what: "The model sees the product and the shortlist, and returns its three most likely HS codes, a confidence score, and — when the description lacks the detail that decides the code — the questions it would need answered. The shortlist is a hint, not a filter: the model may pick outside it. A product seen before is served from the cache instead of a new model call. The model only proposes; nothing it says about money is used.",
    example: <><span className="mono">6110</span> knit pullover (0.91) · <span className="mono">6109</span> t-shirt · <span className="mono">6205</span> woven shirt</>,
  },
  {
    title: "Duty rate",
    one: "Look up the live rate",
    kind: "deterministic",
    what: "The duty rate is read from the tariff table that a nightly job syncs from the official USITC schedule. A live rate is used only when every tariff line under the code agrees; if they differ, the pipeline falls back to the static reference rate.",
    example: <><span className="mono">6109.10.00</span> → <span className="mono">16.5%</span> from the synced table (the old static rate said 16%).</>,
  },
  {
    title: "Assess",
    one: "Duty, tax, compliance",
    kind: "deterministic",
    what: "A pure function computes duty, destination tax and the total landed cost, and raises compliance flags: restricted or prohibited goods, licences, tax-free thresholds for small parcels. Same inputs, same numbers, every time — which is what makes them auditable.",
    example: <>Chapter 61 into Japan: 9% duty + 10% consumption tax on $120 → <span className="mono">$143.88 landed</span></>,
  },
  {
    title: "Route",
    one: "Clear, review, ask or block",
    kind: "deterministic",
    what: "A compliance block always wins. Otherwise, confidence at or above 0.85 clears automatically (0.95 for parcels worth $1,000 or more). Below the bar, the shipment goes back to the shipper if the model flagged missing information, and to a human reviewer if it did not.",
    example: <>0.91 → <span className="mono">cleared</span>. A $1,450 watch at 0.74 → <span className="mono">needs review</span>. Ammunition → <span className="mono">blocked</span>.</>,
  },
  {
    title: "Review",
    one: "A person decides",
    kind: "human",
    what: "The workflow pauses — it does not hold a server — until a reviewer picks one of the model's three candidates or enters their own code. That decision wakes the workflow, which applies the chosen code and records who decided in the audit log. With no decision in three days it times out and stays in the queue. In this prototype a reviewer also resolves the ask-the-shipper cases.",
    example: <>Reviewer picks <span className="mono">9102</span> for the watch → the paused workflow resumes and clears it.</>,
  },
];

/** The click-through pipeline diagram on the home page. */
export function PipelineFlow() {
  const [active, setActive] = useState(0);
  const step = STEPS[active]!;
  const kind = KIND_LABEL[step.kind];

  return (
    <>
      <div className="flow">
        {STEPS.map((s, i) => (
          <button
            key={s.title}
            className={`flow-step${i === active ? " active" : ""}${s.kind === "ai" ? " is-ai" : ""}`}
            onClick={() => setActive(i)}
            aria-pressed={i === active}
          >
            <span className="flow-num">{i + 1}</span>
            <div className="flow-title">{s.title}</div>
            <div className="flow-one">{s.one}</div>
          </button>
        ))}
      </div>

      <div className="flow-detail">
        <h3>
          {active + 1}. {step.title}
          <span className={`badge badge-${kind.badge}`}>{kind.text}</span>
        </h3>
        <p>{step.what}</p>
        <div className="flow-example">
          <b>Example</b>
          {step.example}
        </div>
      </div>
    </>
  );
}
