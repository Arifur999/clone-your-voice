import { findByToken, unlinkComputer } from "@/services/linkedComputer.services";

export async function POST(request: Request) {
  const linked = await findByToken(request.headers.get("authorization"));
  if (linked) await unlinkComputer(linked.user);
  return new Response(null, { status: 204 });
}
