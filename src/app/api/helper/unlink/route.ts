import { disconnectComputer } from "@/services/computerStudio.services";
import { findByToken } from "@/services/linkedComputer.services";

export async function POST(request: Request) {
  const linked = await findByToken(request.headers.get("authorization"));
  if (linked) await disconnectComputer(linked.user);
  return new Response(null, { status: 204 });
}
