import "server-only";
import { headers } from "next/headers";
import { IS_CLOUD } from "@/lib/limits";
import { z } from "@/lib/zod";
import { storage } from "./storage";

// Slows down guessing passwords and making accounts in bulk.

const MINUTE = 60_000;
export const LIMITS = {
  login: { tries: 5, ms: MINUTE },
  // Accounts, and how often the form is sent for one, because a name may be taken.
  signUp: { tries: 5, ms: 24 * 60 * MINUTE },
  signUpForm: { tries: 20, ms: 10 * MINUTE },
  link: { tries: 10, ms: 10 * MINUTE },
};

const KEY = "tries.json";
// Made-up names must not fill the storage.
const MAX_KEPT = 1_000;
const triesSchema = z.record(z.string(), z.object({ count: z.number(), until: z.number() }));

// Counted per visitor, so nobody can lock somebody else out. Vercel sets this header itself. On
// your own computer a visitor could make it up, so there everyone counts as one.
export const getVisitor = async () => (IS_CLOUD && (await headers()).get("x-vercel-forwarded-for")) || "local";

// Counts the try before it is made, so many at the same moment do not get through together.
export const takeTry = async (kind: keyof typeof LIMITS, who: string): Promise<boolean> => {
  const { tries, ms } = LIMITS[kind];
  const id = `${kind} ${who}`;
  let isAllowed = false;
  await storage.changeJson(KEY, (saved) => {
    const now = Date.now();
    const open = Object.entries(triesSchema.safeParse(saved).data ?? {}).filter(([, { until }]) => until > now);
    const mine = open.find(([key]) => key === id)?.[1] ?? { count: 0, until: now + ms };
    isAllowed = mine.count < tries;
    if (!isAllowed) return null;
    return Object.fromEntries([...open.filter(([key]) => key !== id).slice(1 - MAX_KEPT), [id, { ...mine, count: mine.count + 1 }]]);
  });
  return isAllowed;
};

// For one that came to nothing, so that it does not count.
export const returnTry = async (kind: keyof typeof LIMITS, who: string) =>
  storage.changeJson(KEY, (saved) => {
    const tries = triesSchema.safeParse(saved).data ?? {};
    const mine = tries[`${kind} ${who}`];
    return mine ? { ...tries, [`${kind} ${who}`]: { ...mine, count: Math.max(0, mine.count - 1) } } : null;
  });

export const forgetTries = async (kind: keyof typeof LIMITS, who: string) =>
  storage.changeJson(KEY, (saved) => {
    const { [`${kind} ${who}`]: mine, ...others } = triesSchema.safeParse(saved).data ?? {};
    return mine ? others : null;
  });
