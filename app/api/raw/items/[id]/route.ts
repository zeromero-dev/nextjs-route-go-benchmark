import { connection } from "next/server";
import { sql } from "@/lib/db";
import { errorJson, parseId } from "@/lib/items";
import { toItem } from "@/lib/raw";

export async function GET(_request: Request, ctx: RouteContext<"/api/raw/items/[id]">) {
  await connection();
  const id = parseId((await ctx.params).id);
  if (id === null) return errorJson(400, "invalid id");
  const [item] = await sql`
    SELECT id, name, description, category, price_cents AS "priceCents", quantity, created_at AS "createdAt"
    FROM items WHERE id = ${id}`;
  return item ? Response.json(toItem(item)) : errorJson(404, "not found");
}
