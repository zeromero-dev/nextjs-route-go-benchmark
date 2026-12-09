import { asc } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { buildReport, reportLimit } from "@/lib/report";
import { items } from "@/lib/schema";

export async function GET(request: Request) {
  await connection();
  const limit = reportLimit(new URL(request.url).searchParams.get("limit"));
  const rows = await db
    .select({ id: items.id, category: items.category, priceCents: items.priceCents, quantity: items.quantity })
    .from(items)
    .orderBy(asc(items.id))
    .limit(limit);
  return Response.json(buildReport(rows));
}
