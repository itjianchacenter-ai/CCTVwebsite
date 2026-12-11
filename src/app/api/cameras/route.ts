import { listCameras, toPublicCamera } from "@/lib/cameras";

export async function GET() {
  return Response.json(listCameras().map(toPublicCamera));
}
