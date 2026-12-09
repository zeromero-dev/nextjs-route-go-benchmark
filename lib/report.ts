// TS twin of internal/report: pull N rows, aggregate in the handler.

export type ReportRow = { id: number; category: string; priceCents: number; quantity: number };

type CategoryStats = {
  category: string;
  count: number;
  totalQuantity: number;
  revenueCents: number;
  avgPriceCents: number;
  stdDevCents: number;
  p50PriceCents: number;
  p95PriceCents: number;
};

export function reportLimit(raw: string | null): number {
  const n = Number.parseInt(raw ?? "", 10);
  return Number.isNaN(n) || n < 1 || n > 100_000 ? 20_000 : n;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

// Nearest-rank percentile on a sorted array.
function percentile(sorted: number[], p: number): number {
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)];
}

export function buildReport(rows: ReportRow[]) {
  const prices = new Map<string, number[]>();
  const stats = new Map<string, CategoryStats>();
  for (const r of rows) {
    let s = stats.get(r.category);
    if (!s) {
      s = {
        category: r.category, count: 0, totalQuantity: 0, revenueCents: 0,
        avgPriceCents: 0, stdDevCents: 0, p50PriceCents: 0, p95PriceCents: 0,
      };
      stats.set(r.category, s);
      prices.set(r.category, []);
    }
    s.count++;
    s.totalQuantity += r.quantity;
    s.revenueCents += r.priceCents * r.quantity;
    prices.get(r.category)!.push(r.priceCents);
  }

  const cats: CategoryStats[] = [];
  for (const [name, s] of stats) {
    const p = prices.get(name)!.sort((a, b) => a - b);
    let sum = 0;
    for (const v of p) sum += v;
    const mean = sum / p.length;
    let sq = 0;
    for (const v of p) sq += (v - mean) ** 2;
    s.avgPriceCents = round2(mean);
    s.stdDevCents = round2(Math.sqrt(sq / p.length));
    s.p50PriceCents = percentile(p, 0.5);
    s.p95PriceCents = percentile(p, 0.95);
    cats.push(s);
  }
  cats.sort((a, b) => (a.category < b.category ? -1 : a.category > b.category ? 1 : 0));

  const top = rows
    .map((r) => ({ id: r.id, valueCents: r.priceCents * r.quantity }))
    .sort((a, b) => b.valueCents - a.valueCents || a.id - b.id)
    .slice(0, 10);

  return { rows: rows.length, categories: cats, top };
}
