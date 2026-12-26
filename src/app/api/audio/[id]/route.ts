import { serveMedia } from "@/lib/serveMedia";

// serveMedia checks the login.
export async function GET(request: Request, { params }: RouteContext<"/api/audio/[id]">) {
  return serveMedia(request, (await params).id, "mp3");
}
