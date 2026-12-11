import { checkGateway } from "@/lib/gateway";

export async function GET() {
  return Response.json(await checkGateway(), { headers: { "Cache-Control": "no-store" } });
}
