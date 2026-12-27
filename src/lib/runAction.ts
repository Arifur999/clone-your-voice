import "server-only";
import { getUser } from "@/lib/auth";
import { describeStop, SAVED_BELOW } from "@/lib/describeStop";
import { firstProblem } from "@/lib/i18n/firstProblem";
import type { AppText, TextKey } from "@/lib/i18n/text";
import { logger } from "@/lib/logger";
import type { z } from "@/lib/zod";
import { ProviderError } from "@/services/providers";
import { readForm } from "@/services/uploads.services";
import type { ActionResult } from "@/types/tts.types";
import type { User } from "@/types/user.types";

interface PartialWork {
  piecesDone: number;
  piecesTotal: number;
  stoppedBy: AppText | null;
}

// For work that is saved as far as it got. `rest` says what to do when that is not everything.
export const describeResult = ({ stoppedBy, ...work }: PartialWork, done: AppText, rest: AppText = SAVED_BELOW): ActionResult =>
  stoppedBy ? { status: "partial", message: describeStop(work, stoppedBy, rest) } : { status: "success", message: done };

export const failure = (message: AppText): ActionResult<never> => ({ status: "error", message });

// Shown when something unexpected goes wrong, and written to the log.
type Fallback = Extract<AppText, TextKey>;

type Run<S extends z.ZodType, T> = (input: z.output<S>, user: User) => Promise<ActionResult<T>>;

// What every Server Action does, written once: check the login, check the input, run, and
// turn any error into a message. Actions never throw.
const execute = async <S extends z.ZodType, T>(
  schema: S,
  readValues: (user: User) => Promise<unknown>,
  fallback: Fallback,
  run: Run<S, T>,
): Promise<ActionResult<T>> => {
  const user = await getUser();
  if (!user) return failure("You are signed out. Reload the page and sign in again.");
  if (user.mustAgree) return failure("The terms of this app have changed. Reload the page to read them.");

  try {
    const parsed = schema.safeParse(await readValues(user));
    if (!parsed.success) return failure(firstProblem(parsed.error));
    return await run(parsed.data, user);
  } catch (error) {
    if (error instanceof ProviderError) return failure(error.text);
    logger.error(fallback, { reason: error instanceof Error ? error.message : "unknown" });
    return failure(fallback);
  }
};

export const runAction = async <S extends z.ZodType, T>(schema: S, values: unknown, fallback: Fallback, run: Run<S, T>) =>
  execute(schema, async () => values, fallback, run);

// For a form that holds files.
export const runFormAction = async <S extends z.ZodType, T>(schema: S, form: FormData, fallback: Fallback, run: Run<S, T>) =>
  execute(schema, async (user) => readForm(user, form), fallback, run);
