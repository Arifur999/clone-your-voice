import { installerFor } from "@/lib/local/installer";
import { VOICE_STUDIO } from "@/lib/local/models";
import { findByToken } from "@/services/linkedComputer.services";
import { findInstaller } from "@/services/studioInstaller.services";

// Tells the helper where VoiceStudio's newest installer is. The helper downloads it from there.
export async function GET(request: Request) {
  if (!(await findByToken(request.headers.get("authorization")))) return Response.json({ message: "Not linked" }, { status: 401 });
  const installer = installerFor({ system: "windows", processor: null, threads: null, memoryGb: null, gpu: null, freeDiskGb: null });
  return Response.json({ url: installer ? await findInstaller(installer.file) : VOICE_STUDIO.download });
}
