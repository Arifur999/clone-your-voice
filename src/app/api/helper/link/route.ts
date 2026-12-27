import { z } from "@/lib/zod";
import { linkComputer } from "@/services/linkedComputer.services";
import { getVisitor, takeTry } from "@/services/throttle.services";

// The helper sends the code that its user typed, and gets the token it signs in with from then on.

const schema = z.object({ code: z.string().max(40), name: z.string().trim().min(1).max(60) });
const refuse = (problem: "wrong-code" | "too-many" | "full", status: number) => Response.json({ problem }, { status });

export async function POST(request: Request) {
  const input = schema.safeParse(await request.json().catch(() => null)).data;
  if (!input) return refuse("wrong-code", 400);
  if (!(await takeTry("link", await getVisitor()))) return refuse("too-many", 429);

  const linked = await linkComputer(input.code, input.name);
  if (linked === "full") return refuse("full", 409);
  return linked === "wrong-code" ? refuse("wrong-code", 400) : Response.json(linked);
}
