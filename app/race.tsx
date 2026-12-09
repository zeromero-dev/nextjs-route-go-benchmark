"use client";

import { useState } from "react";

// Browser-side race between the TS and Go versions of each endpoint. It's a
// visual demo for the video; the real numbers come from bench/run.mjs (oha).

type Impl = "ts" | "raw" | "go";

type Scenario = {
  id: string;
  label: string;
  impls: Impl[];
  requests: number;
  url: (impl: Impl, i: number) => string;
  init?: RequestInit;
};

const itemBody = JSON.stringify({
  name: "demo-item",
  description: "created from the demo page",
  category: "tools",
  priceCents: 1999,
  quantity: 5,
});

const scenarios: Scenario[] = [
  { id: "hello", label: "GET /hello", impls: ["ts", "go"], requests: 500, url: (impl) => `/api/${impl}/hello` },
  {
    id: "get-item",
    label: "GET /items/[id]",
    impls: ["ts", "raw", "go"],
    requests: 500,
    url: (impl, i) => `/api/${impl}/items/${1 + ((i * 7919) % 99999)}`,
  },
  {
    id: "list",
    label: "GET /items?q=…",
    impls: ["ts", "raw", "go"],
    requests: 300,
    url: (impl) => `/api/${impl}/items?q=item-0&category=books&limit=50`,
  },
  {
    id: "create",
    label: "POST /items",
    impls: ["ts", "go"],
    requests: 300,
    url: (impl) => `/api/${impl}/items`,
    init: { method: "POST", body: itemBody, headers: { "Content-Type": "application/json" } },
  },
  { id: "report", label: "GET /report (20k rows)", impls: ["ts", "raw", "go"], requests: 60, url: (impl) => `/api/${impl}/report` },
];

const implLabel: Record<Impl, string> = { ts: "route.ts · Drizzle", raw: "route.ts · raw SQL", go: "route.go · pgx" };
const implColor: Record<Impl, string> = { ts: "bg-sky-500", raw: "bg-violet-500", go: "bg-emerald-500" };

type Result = { rps: number; avgMs: number; errors: number };

const CONCURRENCY = 6; // browsers cap HTTP/1.1 connections per host at ~6

async function race(s: Scenario, impl: Impl): Promise<Result> {
  let next = 0;
  let errors = 0;
  let totalMs = 0;
  const start = performance.now();
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < s.requests) {
        const i = next++;
        const t = performance.now();
        try {
          const res = await fetch(s.url(impl, i), { ...s.init, cache: "no-store" });
          await res.arrayBuffer();
          if (!res.ok) errors++;
        } catch {
          errors++;
        }
        totalMs += performance.now() - t;
      }
    }),
  );
  const elapsed = (performance.now() - start) / 1000;
  return { rps: s.requests / elapsed, avgMs: totalMs / s.requests, errors };
}

export function Race() {
  const [results, setResults] = useState<Record<string, Partial<Record<Impl, Result>>>>({});
  const [running, setRunning] = useState<string | null>(null);

  async function run(s: Scenario) {
    setRunning(s.id);
    setResults((r) => ({ ...r, [s.id]: {} }));
    for (const impl of s.impls) {
      await race(s, impl); // warm-up pass, discarded
      const result = await race(s, impl);
      setResults((r) => ({ ...r, [s.id]: { ...r[s.id], [impl]: result } }));
    }
    setRunning(null);
  }

  return (
    <div className="flex flex-col gap-4">
      {scenarios.map((s) => {
        const res = results[s.id] ?? {};
        const best = Math.max(1, ...Object.values(res).map((r) => r?.rps ?? 0));
        return (
          <section key={s.id} className="rounded-xl border border-black/10 p-5 dark:border-white/15">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-mono text-base font-semibold">{s.label}</h2>
                <p className="text-sm text-zinc-500">{s.requests} requests × {s.impls.length} implementations</p>
              </div>
              <button
                onClick={() => run(s)}
                disabled={running !== null}
                className="rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-40"
              >
                {running === s.id ? "Running…" : "Run"}
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {s.impls.map((impl) => {
                const r = res[impl];
                return (
                  <div key={impl} className="grid grid-cols-[10rem_1fr_9rem] items-center gap-3 text-sm max-sm:grid-cols-[7rem_1fr]">
                    <span className="font-mono text-zinc-600 dark:text-zinc-400">{implLabel[impl]}</span>
                    <div className="h-6 overflow-hidden rounded bg-black/5 dark:bg-white/10">
                      <div
                        className={`h-full ${implColor[impl]} transition-[width] duration-700`}
                        style={{ width: r ? `${(r.rps / best) * 100}%` : "0%" }}
                      />
                    </div>
                    <span className="text-right font-mono tabular-nums max-sm:col-span-2 max-sm:text-left">
                      {r ? `${Math.round(r.rps).toLocaleString("en-US")} req/s · ${r.avgMs.toFixed(1)} ms` : "—"}
                      {r?.errors ? ` · ${r.errors} err` : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
