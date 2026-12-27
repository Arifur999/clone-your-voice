import { readMaker } from "@/lib/local/computer";
import { z } from "@/lib/zod";
import { giveOrders } from "@/services/helper.services";
import { findByToken, sharedFoldersSchema, studioInstallSchema } from "@/services/linkedComputer.services";
import { STUDIO_POWERS } from "@/types/computer.types";

// It only tells the name of the card. The rest is worked out here, so it can get better without
// a new helper.
const factsSchema = z.object({
  system: z.literal("windows"),
  processor: z.string().max(200).nullable(),
  threads: z.number().nullable(),
  memoryGb: z.number().nullable(),
  gpu: z.object({ name: z.string().max(200), memoryGb: z.number().nullable() }).transform((gpu) => ({ ...gpu, maker: readMaker(gpu.name) })).nullable(),
  freeDiskGb: z.number().nullable(),
});

// The helper tells how the computer is doing, and gets what it has to do.

const schema = z.object({
  studio: z.enum(STUDIO_POWERS),
  // Only sent now and then.
  computer: factsSchema.nullable().default(null),
  busy: z.array(z.string().max(60)).max(200),
  version: z.string().max(20).nullable().default(null),
  folders: sharedFoldersSchema.nullable().default(null),
  install: studioInstallSchema.nullable().default(null),
});

export async function POST(request: Request) {
  const linked = await findByToken(request.headers.get("authorization"));
  if (!linked) return Response.json({ message: "Not linked" }, { status: 401 });
  const report = schema.safeParse(await request.json().catch(() => null)).data;
  if (!report) return Response.json({ message: "Not understood" }, { status: 400 });

  const { computer: facts, ...told } = report;
  return Response.json(await giveOrders(linked.user, linked.computer, { ...told, facts }));
}
