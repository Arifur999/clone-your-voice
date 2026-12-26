import "server-only";
import { getUser } from "@/lib/auth";
import { logger } from "@/lib/logger";
import type { z } from "@/lib/zod";
import { ProviderError } from "@/services/providers";
import { readForm } from "@/services/uploads.services";
import type { ActionResult } from "@/types/tts.types";
import type { User } from "@/types/user.types";

interface PartialWork {
  piecesDone: number;
  piecesTotal: number;
  stoppedBy: string | null;
}

// For work that is saved as far as it got.
export const describeResult = ({ piecesDone, piecesTotal, stoppedBy }: PartialWork, done: string): ActionResult =>
  stoppedBy
    ? { status: "partial", message: `Stopped after part ${piecesDone} of ${piecesTotal}: ${stoppedBy} The finished part is saved below.` }
    : { status: "success", message: done };

export const failure = (message: string): ActionResult<never> => ({ status: "error", message });

type Run<S extends z.ZodType, T> = (input: z.output<S>, user: User) => Promise<ActionResult<T>>;

// What every Server Action does, written once: check the login, check the input, run, and
// turn any error into a message. Actions never throw.
const execute = async <S extends z.ZodType, T>(
  schema: S,
  readValues: (user: User) => Promise<unknown>,
  fallback: string,
  run: Run<S, T>,
): Promise<ActionResult<T>> => {
  const user = await getUser();
  if (!user) return failure("You are signed out. Reload the page and sign in again.");

  try {
    const parsed = schema.safeParse(await readValues(user));
    if (!parsed.success) return failure(parsed.error.issues[0]?.message ?? "Check the form and try again.");
    return await run(parsed.data, user);
  } catch (error) {
    if (error instanceof ProviderError) return failure(error.message);
    logger.error(fallback, { reason: error instanceof Error ? error.message : "unknown" });
    return failure(fallback);
  }
};

export const runAction = async <S extends z.ZodType, T>(schema: S, values: unknown, fallback: string, run: Run<S, T>) =>
  execute(schema, async () => values, fallback, run);

// For a form that holds files.
export const runFormAction = async <S extends z.ZodType, T>(schema: S, form: FormData, fallback: string, run: Run<S, T>) =>
  execute(schema, async (user) => readForm(user, form), fallback, run);
