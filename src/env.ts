import "server-only";
import { IS_CLOUD } from "@/lib/limits";
import { z } from "@/lib/zod";

// An empty line in .env.local ("NAME=") means "not set", so defaults still apply.
const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const schema = z.object({
  APP_PASSWORD: z.string().min(8),
  SESSION_SECRET: z.string().min(32),
  DATA_DIR: z.preprocess(emptyToUndefined, z.string().default("./data")),
  USERS_MAY_USE_LOCAL_APIS: z.preprocess(emptyToUndefined, z.stringbool().default(false)),
  // Only used on Vercel, which has no disk for DATA_DIR. Both come from the project's storage.
  DATABASE_URL: IS_CLOUD ? z.string().min(1) : z.string().optional(),
  BLOB_READ_WRITE_TOKEN: IS_CLOUD ? z.string().min(1) : z.string().optional(),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

// Validated on first use, not at import, because `next build` runs without runtime env.
// instrumentation.ts calls this at server start, so a missing variable still fails the boot.
export const getEnv = (): Env => {
  cached ??= schema.parse(process.env);
  return cached;
};
