import { connection } from "next/server";
import { sql } from "@/lib/db";
import { buildReport, reportLimit, type ReportRow } from "@/lib/report";

export async function GET(request: Request) {
  await connection();
  const limit = reportLimit(new URL(request.url).searchParams.get("limit"));
  const rows = await sql<ReportRow[]>`
    SELECT id, category, price_cents AS "priceCents", quantity
    FROM items ORDER BY id LIMIT ${limit}`;
  return Response.json(buildReport(rows));
}
