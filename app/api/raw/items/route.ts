import { connection } from "next/server";
import { sql } from "@/lib/db";
import { clamp } from "@/lib/items";
import { toItem } from "@/lib/raw";

export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const limit = clamp(params.get("limit"), 50, 1, 100);
  const offset = clamp(params.get("offset"), 0, 0, 1_000_000);

  const list = await sql`
    SELECT id, name, description, category, price_cents AS "priceCents", quantity, created_at AS "createdAt"
    FROM items
    WHERE (${q} = '' OR name LIKE ${q} || '%') AND (${category} = '' OR category = ${category})
    ORDER BY id LIMIT ${limit} OFFSET ${offset}`;

  return Response.json({ items: list.map(toItem), limit, offset });
}
