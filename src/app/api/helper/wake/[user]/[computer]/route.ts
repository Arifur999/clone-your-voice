import { NOT_FOUND } from "@/services/storage/storage.types";
import { readWake, wakeHeaders } from "@/services/linkedComputer.services";
import { z } from "@/lib/zod";

// Every linked computer asks this all day, so Vercel's cache answers. It takes no login, because
// an answer to a request with one is not kept. Whoever knows the ids only learns a number.
export async function GET(_: Request, { params }: RouteContext<"/api/helper/wake/[user]/[computer]">) {
  const { user, computer } = await params;
  if (!z.uuid().safeParse(computer).success) return NOT_FOUND();
  return Response.json({ wake: await readWake(user, computer) }, { headers: wakeHeaders(computer) });
}
