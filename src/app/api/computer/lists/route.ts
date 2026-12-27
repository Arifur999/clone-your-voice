import { getUser } from "@/lib/auth";
import { refreshLists } from "@/services/localStudio.services";
import { ProviderError } from "@/services/providers";

// Asks the linked computer for its voices and models again. Takes a few seconds.
export async function POST() {
  const user = await getUser();
  if (!user) return Response.json({ message: "Sign in first" }, { status: 401 });
  try {
    await refreshLists(user);
    return new Response(null, { status: 204 });
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    // The ones from last time are still there.
    return Response.json({ message: error.message }, { status: 503 });
  }
}
