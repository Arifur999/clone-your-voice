import { connection } from "next/server";
import { logger } from "@/lib/logger";
import { checkTools } from "@/services/ffmpeg.services";
import { checkWake } from "@/services/linkedComputer.services";
import { storage } from "@/services/storage";

const CHECKS = { storage: async () => storage.check(), ffmpeg: checkTools, wake: checkWake };

// Open to everyone, so it only says what works. Asked once a minute at most.
const KEEP_MS = 60_000;
let last: { at: number; result: Promise<Record<string, boolean>> } | null = null;

const runChecks = async () =>
  Object.fromEntries(
    await Promise.all(
      Object.entries(CHECKS).map(async ([name, check]) => {
        try {
          await check();
          return [name, true];
        } catch (error) {
          logger.error("Health check failed", { name, reason: error instanceof Error ? error.message : "unknown" });
          return [name, false];
        }
      }),
    ),
  ) as Record<string, boolean>;

export async function GET() {
  await connection();
  if (!last || last.at + KEEP_MS < Date.now()) last = { at: Date.now(), result: runChecks() };
  const result = await last.result;
  return Response.json(result, { status: Object.values(result).every(Boolean) ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
