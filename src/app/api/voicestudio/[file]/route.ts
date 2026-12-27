import { getUser } from "@/lib/auth";
import { INSTALLER_FILES } from "@/lib/local/installer";
import { findInstaller } from "@/services/studioInstaller.services";
import { NOT_FOUND } from "@/services/storage/storage.types";

// Starts the download of VoiceStudio's newest installer.
export async function GET(_: Request, { params }: RouteContext<"/api/voicestudio/[file]">) {
  if (!(await getUser())) return Response.json({ message: "Sign in first" }, { status: 401 });
  const { file } = await params;
  return INSTALLER_FILES.includes(file) ? Response.redirect(await findInstaller(file)) : NOT_FOUND();
}
