import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { decodeInput, errorJson, parseId } from "@/lib/items";
import { items } from "@/lib/schema";

type Ctx = RouteContext<"/api/ts/items/[id]">;

export async function GET(_request: Request, ctx: Ctx) {
  await connection();
  const id = parseId((await ctx.params).id);
  if (id === null) return errorJson(400, "invalid id");
  const [item] = await db.select().from(items).where(eq(items.id, id));
  return item ? Response.json(item) : errorJson(404, "not found");
}

export async function PUT(request: Request, ctx: Ctx) {
  const id = parseId((await ctx.params).id);
  if (id === null) return errorJson(400, "invalid id");
  const input = await decodeInput(request);
  if (typeof input === "string") return errorJson(400, input);
  const [item] = await db.update(items).set(input).where(eq(items.id, id)).returning();
  return item ? Response.json(item) : errorJson(404, "not found");
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const id = parseId((await ctx.params).id);
  if (id === null) return errorJson(400, "invalid id");
  const deleted = await db.delete(items).where(eq(items.id, id)).returning({ id: items.id });
  return deleted.length ? new Response(null, { status: 204 }) : errorJson(404, "not found");
}
