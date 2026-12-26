import "server-only";
import { getUser } from "@/lib/auth";
import { getMediaKey } from "@/services/generations.services";
import { storage } from "@/services/storage";
import { NOT_FOUND } from "@/services/storage/storage.types";

// Plays one saved MP3 or MP4. Add ?download to save it as a file instead.
export const serveMedia = async (request: Request, id: string, extension: "mp3" | "mp4") => {
  const user = await getUser();
  if (!user) return Response.json({ message: "Sign in first" }, { status: 401 });

  const key = getMediaKey(user, id, extension);
  if (!key) return NOT_FOUND();
  const isDownload = new URL(request.url).searchParams.has("download");
  return storage.serveFile(key, request, isDownload ? `voice-${id.slice(0, 8)}.${extension}` : null);
};
