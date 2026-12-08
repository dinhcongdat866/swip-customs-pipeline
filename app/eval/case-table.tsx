"use client";

import { useState } from "react";
import type { CaseKind, EvalCase } from "@/eval/summary";

type Filter = "all" | CaseKind;

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "fixed", label: "Retrieval fixed" },
  { key: "broke", label: "Retrieval broke" },
  { key: "both_wrong", label: "Wrong both ways" },
  { key: "both_right", label: "Right both ways" },
];

/** Filterable list of every eval case: expected heading vs the two runs. */
export function CaseTable({ cases }: { cases: EvalCase[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = filter === "all" ? cases : cases.filter((c) => c.kind === filter);
  const countOf = (f: Filter) => (f === "all" ? cases.length : cases.filter((c) => c.kind === f).length);

  return (
    <>
      <div className="chips" role="group" aria-label="Filter cases">
        {FILTERS.map((f) => (
          <button key={f.key} className="chip" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
            {f.label}
            <span>{countOf(f.key)}</span>
          </button>
        ))}
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Ruling</th>
              <th>Product</th>
              <th>Correct</th>
              <th>Model alone</th>
              <th>With retrieval</th>
              <th>Confidence</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.id}>
                <td className="mono">
                  <a href={c.url} target="_blank" rel="noreferrer">{c.id}</a>
                </td>
                <td>{c.description}</td>
                <td className="mono">{c.expected}</td>
                <td className="mono"><Guess code={c.noRag} ok={c.noRag === c.expected} /></td>
                <td className="mono"><Guess code={c.rag} ok={c.rag === c.expected} /></td>
                <td className="mono">{c.ragConf.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Guess({ code, ok }: { code: string; ok: boolean }) {
  return (
    <span className={ok ? "ok" : "bad"}>
      {code} {ok ? "✓" : "✗"}
      <span className="sr-only">{ok ? "correct" : "wrong"}</span>
    </span>
  );
}
