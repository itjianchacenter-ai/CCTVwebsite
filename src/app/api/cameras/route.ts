import { listCameras, toPublicCamera } from "@/lib/cameras";
import { getStatus } from "@/lib/monitor";
import { cameraStates } from "@/lib/status-shared";

export async function GET() {
  const states = cameraStates(await getStatus());
  return Response.json(listCameras().map((c) => toPublicCamera(c, states.get(c.id))), { headers: { "Cache-Control": "no-store" } });
}
