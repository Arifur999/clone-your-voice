import { getUser } from "@/lib/auth";
import { getConnection } from "@/services/connections.services";
import { ProviderError, providerMethod } from "@/services/providers";

// Plays the sample of a voice whose API only answers this server. The connection has to be the
// user's own.
export async function GET(_: Request, { params }: RouteContext<"/api/voices/[connectionId]/[voiceId]">) {
  const user = await getUser();
  if (!user) return Response.json({ message: "Sign in first" }, { status: 401 });

  const { connectionId, voiceId } = await params;
  try {
    const connection = await getConnection(user, connectionId);
    const sample = await providerMethod(connection, "readSample")(connection, voiceId);
    return new Response(new Uint8Array(sample), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    return Response.json({ message: error.message }, { status: 404 });
  }
}
