import { errorJson } from "@/lib/items";
import { processEvents, verify } from "@/lib/webhook";

export async function POST(request: Request) {
  const body = Buffer.from(await request.arrayBuffer());
  if (body.length > 5 << 20) return errorJson(413, "body too large");
  if (!verify(body, request.headers.get("x-signature"))) return errorJson(401, "invalid signature");
  try {
    return Response.json(processEvents(body));
  } catch {
    return errorJson(400, "invalid JSON");
  }
}
