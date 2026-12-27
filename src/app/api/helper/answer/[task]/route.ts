import { z } from "@/lib/zod";
import { takeAnswer } from "@/services/helper.services";
import { findByToken } from "@/services/linkedComputer.services";
import { HELPER_PROBLEMS } from "@/types/computer.types";

// What VoiceStudio answered, just as it came. The headers say with which status and type.

const schema = z.object({
  task: z.string().regex(/^[0-9a-f-]{36}(_\d+)?$/),
  status: z.coerce.number().int().min(0).max(599),
  type: z.string().max(200).nullable(),
  problem: z.enum(HELPER_PROBLEMS).nullable(),
});

export async function POST(request: Request, { params }: RouteContext<"/api/helper/answer/[task]">) {
  const linked = await findByToken(request.headers.get("authorization"));
  if (!linked) return Response.json({ message: "Not linked" }, { status: 401 });

  const { headers } = request;
  const about = schema.safeParse({
    task: (await params).task,
    status: headers.get("x-studio-status"),
    type: headers.get("x-studio-type"),
    problem: headers.get("x-studio-problem"),
  }).data;
  if (!about) return Response.json({ message: "Not understood" }, { status: 400 });

  const { task, ...answer } = about;
  await takeAnswer(linked.user, task, { ...answer, body: Buffer.from(await request.arrayBuffer()) });
  return new Response(null, { status: 204 });
}
