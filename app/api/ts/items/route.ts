import { and, asc, eq, like } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { clamp, decodeInput, errorJson } from "@/lib/items";
import { items } from "@/lib/schema";

export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const limit = clamp(params.get("limit"), 50, 1, 100);
  const offset = clamp(params.get("offset"), 0, 0, 1_000_000);

  const list = await db
    .select()
    .from(items)
    .where(and(q ? like(items.name, `${q}%`) : undefined, category ? eq(items.category, category) : undefined))
    .orderBy(asc(items.id))
    .limit(limit)
    .offset(offset);

  return Response.json({ items: list, limit, offset });
}

export async function POST(request: Request) {
  const input = await decodeInput(request);
  if (typeof input === "string") return errorJson(400, input);
  const [item] = await db.insert(items).values(input).returning();
  return Response.json(item, { status: 201 });
}
