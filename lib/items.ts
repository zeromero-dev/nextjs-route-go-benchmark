// TS twin of internal/items: same validation rules and response shapes.

export const categories = new Set([
  "books", "games", "tools", "garden", "toys", "music",
  "sports", "beauty", "food", "office", "auto", "pets",
]);

export type ItemInput = {
  name: string;
  description: string;
  category: string;
  priceCents: number;
  quantity: number;
};

export async function decodeInput(request: Request): Promise<ItemInput | string> {
  const text = await request.text();
  if (text.length > 1 << 20) return "body too large";
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text);
  } catch {
    return "invalid JSON";
  }
  const { name, description = "", category, priceCents, quantity } = body ?? {};
  if (typeof name !== "string" || name.length < 1 || name.length > 200) {
    return "name must be 1-200 characters";
  }
  if (typeof description !== "string" || description.length > 2000) {
    return "description must be at most 2000 characters";
  }
  if (typeof category !== "string" || !categories.has(category)) return "unknown category";
  if (!Number.isInteger(priceCents) || (priceCents as number) < 0) {
    return "priceCents must be a non-negative integer";
  }
  if (!Number.isInteger(quantity) || (quantity as number) < 0) {
    return "quantity must be a non-negative integer";
  }
  return {
    name,
    description,
    category,
    priceCents: priceCents as number,
    quantity: quantity as number,
  };
}

export function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id >= 1 ? id : null;
}

export function clamp(raw: string | null, def: number, lo: number, hi: number): number {
  const n = Number.parseInt(raw ?? "", 10);
  return Number.isNaN(n) ? def : Math.max(lo, Math.min(hi, n));
}

export const errorJson = (status: number, error: string) => Response.json({ error }, { status });
