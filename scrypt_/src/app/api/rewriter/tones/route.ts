import { listRewriteTones } from "@/lib/rewriter";

export async function GET() {
  return Response.json({ tones: await listRewriteTones() }, { headers: { "cache-control": "no-store" } });
}
