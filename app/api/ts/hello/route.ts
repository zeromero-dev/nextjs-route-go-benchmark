import { connection } from "next/server";

export async function GET() {
  // Opt out of prerendering (Cache Components) so this runs per request like route.go.
  await connection();
  return Response.json({ message: "Hello from TS!" });
}
