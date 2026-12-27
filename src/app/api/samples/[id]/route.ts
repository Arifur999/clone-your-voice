import { getUser } from "@/lib/auth";
import { getSampleKey } from "@/services/samples.services";
import { storage } from "@/services/storage";
import { NOT_FOUND } from "@/services/storage/storage.types";

// Plays a voice sample that the user kept.
export async function GET(request: Request, { params }: RouteContext<"/api/samples/[id]">) {
  const user = await getUser();
  if (!user) return Response.json({ message: "Sign in first" }, { status: 401 });
  const key = getSampleKey(user, (await params).id);
  return key ? storage.serveFile(key, request, null) : NOT_FOUND();
}
