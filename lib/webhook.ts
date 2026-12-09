import { createHmac, timingSafeEqual } from "node:crypto";

// TS twin of internal/webhook: verify HMAC-SHA256 over the raw body, then
// parse and aggregate the events.

const secret = () => process.env.WEBHOOK_SECRET || "bench-secret";

export function verify(body: Buffer, header: string | null): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const got = Buffer.from(header.slice("sha256=".length), "hex");
  const want = createHmac("sha256", secret()).update(body).digest();
  return got.length === want.length && timingSafeEqual(got, want);
}

type Payload = { events: { id: string; type: string; amount: number }[] };

export function processEvents(body: Buffer) {
  const payload: Payload = JSON.parse(body.toString("utf8"));
  const totals: Record<string, number> = {};
  for (const e of payload.events ?? []) {
    totals[e.type] = (totals[e.type] ?? 0) + e.amount;
  }
  return { ok: true, events: payload.events?.length ?? 0, totals };
}
