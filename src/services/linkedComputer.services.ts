import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { dangerouslyDeleteByTag } from "@vercel/functions";
import { makeLinkCode, readLinkCode } from "@/lib/computer/linkCode";
import { IS_CLOUD } from "@/lib/limits";
import type { Computer } from "@/lib/local/computer";
import { logger } from "@/lib/logger";
import { safeEqual } from "@/lib/session";
import { z } from "@/lib/zod";
import { STUDIO_POWERS, type SharedFolder, type StudioCommand, type StudioInstall, type StudioPower } from "@/types/computer.types";
import type { User } from "@/types/user.types";
import { ProviderError } from "./providers/http";
import { storage } from "./storage";
import { userKey } from "./userFolder";

// The computer that a user linked, one for each user. Its helper program asks for work every
// second or two while somebody uses it. Otherwise it only looks at "wake", an answer that
// Vercel's cache gives, because asking the database all day would use up its free hours.

const MINUTE = 60_000;
const CODE_MS = 10 * MINUTE;
const ACTIVE_MS = MINUTE;
const ONLINE_MS = 20_000;
// Often enough to look online, without a write for every question.
const SEEN_EVERY_MS = 8_000;
const WAKE_EVERY_MS = 8_000;
export const MAX_COMPUTERS = 50;
// Every computer looks at "wake" all day, and Vercel gives 1,000,000 free requests a month to all
// of them together. So the more there are, the less often each one looks.
const LOOK_SECONDS = { least: 20, forEachComputer: 4 };

const computerFactsSchema: z.ZodType<Computer> = z.object({
  system: z.enum(["windows", "mac", "linux", "phone"]).nullable(),
  processor: z.string().max(200).nullable(),
  threads: z.number().nullable(),
  memoryGb: z.number().nullable(),
  gpu: z.object({ name: z.string().max(200), maker: z.enum(["nvidia", "amd", "intel", "apple", "other"]), memoryGb: z.number().nullable() }).nullable(),
  freeDiskGb: z.number().nullable(),
});

export const sharedFoldersSchema: z.ZodType<SharedFolder[]> = z.array(z.object({ id: z.string().regex(/^[0-9a-f]{12}$/), name: z.string().max(260) })).max(10);

export const studioInstallSchema: z.ZodType<StudioInstall> = z.object({ percent: z.number().min(0).max(100).nullable(), hasFailed: z.boolean() });

const savedSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  // Only the hash, so the file does not contain a working token.
  tokenHash: z.string(),
  // Goes up when the computer has to ask for work.
  wake: z.number(),
  wokenAt: z.number(),
  activeUntil: z.number(),
  seenAt: z.number(),
  studio: z.enum(STUDIO_POWERS).nullable(),
  facts: computerFactsSchema.nullable(),
  command: z.enum(["start", "stop", "open", "install"]).nullable(),
  // When its voices and models were asked.
  listedAt: z.number(),
  // When something that it made was saved last.
  madeAt: z.number().default(0),
  // How long it sleeps between two looks at "wake".
  lookSeconds: z.number().default(LOOK_SECONDS.least),
  // Whether it had a speech-to-text model then.
  canListen: z.boolean().default(true),
  // The first helper did not tell these two.
  version: z.string().nullable().default(null),
  folders: sharedFoldersSchema.nullable().default(null),
  install: studioInstallSchema.nullable().default(null),
});
export type SavedComputer = z.infer<typeof savedSchema>;

const computerKey = (user: User) => userKey(user, "computer.json");
const toComputer = (saved: unknown) => savedSchema.safeParse(saved).data ?? null;

export const findComputer = async (user: User): Promise<SavedComputer | null> => toComputer(await storage.readJson(computerKey(user)));

const changeComputer = async (user: User, change: (computer: SavedComputer) => SavedComputer | null) =>
  storage.changeJson(computerKey(user), (saved) => {
    const computer = toComputer(saved);
    return computer && change(computer);
  });

export const isOnline = ({ seenAt }: SavedComputer) => seenAt > Date.now() - ONLINE_MS;

// ---- Which users have one

const LINKED_KEY = "computers.json";
const linkedSchema = z.array(z.string());
export const countComputers = async () => (linkedSchema.safeParse(await storage.readJson(LINKED_KEY)).data ?? []).length;
const changeLinked = async (change: (userIds: string[]) => string[] | null) =>
  storage.changeJson(LINKED_KEY, (saved) => change(linkedSchema.safeParse(saved).data ?? []));

// The owner always finds a place.
const takePlace = async (user: User): Promise<boolean> => {
  let hasPlace = true;
  await changeLinked((userIds) => {
    hasPlace = !IS_CLOUD || user.isOwner || userIds.includes(user.id) || userIds.filter((id) => id !== "owner").length < MAX_COMPUTERS - 1;
    return hasPlace && !userIds.includes(user.id) ? [...userIds, user.id] : null;
  });
  return hasPlace;
};

// Also for a user who is deleted, whose folder is gone by then.
export const leavePlace = async (user: User) => changeLinked((userIds) => (userIds.includes(user.id) ? userIds.filter((id) => id !== user.id) : null));

// ---- Waking it

const wakeTag = (id: string) => `computer-${id}`;
const WAKE_CACHE_SECONDS = 2 * 60 * 60;

export const wakeHeaders = (id: string) => ({
  "Cache-Control": "public, max-age=0, must-revalidate",
  // Kept by Vercel only, until forgetWake.
  "Vercel-CDN-Cache-Control": `max-age=${WAKE_CACHE_SECONDS}`,
  "Vercel-Cache-Tag": wakeTag(id),
});

export const forgetWake = async (id: string) => {
  if (IS_CLOUD) await dangerouslyDeleteByTag(wakeTag(id));
};

// For the health check. If this fails, a computer that sleeps hears of new work up to two hours late.
const NOBODYS_COMPUTER = "00000000-0000-4000-8000-000000000000";
export const checkWake = async () => forgetWake(NOBODYS_COMPUTER);

// Null when it is no longer linked.
export const readWake = async (userId: string, id: string): Promise<number | null> => {
  const user = toUser(userId);
  const computer = user && (await findComputer(user));
  return computer?.id === id ? computer.wake : null;
};

// Called while somebody looks at a page that needs the computer, and when there is work for it.
export const wakeComputer = async (user: User, command?: StudioCommand) => {
  let wokenId: string | null = null;
  await changeComputer(user, (computer) => {
    const now = Date.now();
    const isAsleep = !isOnline(computer) && computer.wokenAt < now - WAKE_EVERY_MS;
    wokenId = isAsleep ? computer.id : null;
    if (!isAsleep && !command && computer.activeUntil > now + ACTIVE_MS / 2) return null;
    return {
      ...computer,
      activeUntil: now + ACTIVE_MS,
      command: command ?? computer.command,
      ...(isAsleep && { wake: computer.wake + 1, wokenAt: now }),
    };
  });
  if (wokenId) await forgetWake(wokenId);
};

// ---- What the helper tells

export interface ComputerReport {
  studio: StudioPower;
  // Only now and then.
  facts: Computer | null;
  version: string | null;
  folders: SharedFolder[] | null;
  install: StudioInstall | null;
}

// Between the click and the first news from the computer.
export const INSTALL_BEGINS: StudioInstall = { percent: 0, hasFailed: false };

// Answers with the command that it has to carry out, which is given once.
export const recordReport = async (user: User, seen: SavedComputer, { facts, ...report }: ComputerReport): Promise<StudioCommand | null> => {
  const { studio, version, folders, install } = seen;
  const isChanged = JSON.stringify([studio, version, folders, install]) !== JSON.stringify([report.studio, report.version, report.folders, report.install]);
  const isNews = isChanged || facts !== null || seen.command !== null || seen.seenAt < Date.now() - SEEN_EVERY_MS;
  if (!isNews) return null;
  let command: StudioCommand | null = null;
  await changeComputer(user, (computer) => {
    command = computer.command;
    const install = command === "install" && report.studio === "missing" ? INSTALL_BEGINS : report.install;
    return { ...computer, ...report, install, facts: facts ?? computer.facts, command: null, seenAt: Date.now() };
  });
  return command;
};

export const recordLists = async (user: User, { canListen, isFresh }: { canListen: boolean; isFresh: boolean }) =>
  changeComputer(user, (computer) => ({ ...computer, canListen, listedAt: isFresh ? Date.now() : 0 }));

// So that every open page shows it, also one that did not see the job.
export const recordMade = async (user: User) => changeComputer(user, (computer) => ({ ...computer, madeAt: Date.now() }));

// So that they are asked again the next time.
export const outdateLists = async (user: User) => changeComputer(user, (computer) => ({ ...computer, listedAt: 0 }));

// Lets it sleep when nobody uses it, and answers how many seconds it sleeps between two looks at
// "wake". Null when somebody came back in the meantime. It counts as not online from here on, so
// that the next visit wakes it at once.
export const restComputer = async (user: User): Promise<number | null> => {
  const lookSeconds = Math.max(LOOK_SECONDS.least, IS_CLOUD ? LOOK_SECONDS.forEachComputer * (await countComputers()) : 0);
  let isResting = false;
  await changeComputer(user, (computer) => {
    isResting = computer.activeUntil < Date.now();
    return isResting ? { ...computer, lookSeconds, seenAt: 0 } : null;
  });
  return isResting ? lookSeconds : null;
};

// ---- Linking

const CODES_KEY = "computer-codes.json";
const codesSchema = z.record(z.string(), z.object({ userId: z.string(), until: z.number() }));
const hash = (secret: string) => createHash("sha256").update(secret).digest("hex");

const changeCodes = async (change: (codes: z.infer<typeof codesSchema>) => z.infer<typeof codesSchema>) =>
  storage.changeJson(CODES_KEY, (saved) =>
    change(Object.fromEntries(Object.entries(codesSchema.safeParse(saved).data ?? {}).filter(([, { until }]) => until > Date.now()))),
  );

// The helper turns it into its token. The user types it there, unless this website is open inside
// the helper. Only the last one works.
export const createLinkCode = async (user: User) => {
  const code = makeLinkCode();
  const until = Date.now() + CODE_MS;
  await changeCodes((codes) => ({
    ...Object.fromEntries(Object.entries(codes).filter(([, { userId }]) => userId !== user.id)),
    [hash(readLinkCode(code))]: { userId: user.id, until },
  }));
  return { code, until };
};

const redeemCode = async (typed: string): Promise<User | null> => {
  const codeHash = hash(readLinkCode(typed));
  let userId: string | null = null;
  await changeCodes(({ [codeHash]: found, ...others }) => {
    userId = found?.userId ?? null;
    return others;
  });
  return userId && toUser(userId);
};

// The name is only for the login, so a helper's user goes without.
const toUser = (id: string): User | null => (id === "owner" || z.uuid().safeParse(id).success ? { id, name: "", isOwner: id === "owner" } : null);

// Replaces the computer that the user had linked before.
export const linkComputer = async (code: string, name: string): Promise<{ token: string } | "wrong-code" | "full"> => {
  const user = await redeemCode(code);
  if (!user) return "wrong-code";
  if (!(await takePlace(user))) return "full";

  const former = await findComputer(user);
  const id = randomUUID();
  const secret = randomBytes(32).toString("base64url");
  const now = Date.now();
  const computer: SavedComputer = {
    id,
    name,
    tokenHash: hash(secret),
    wake: 1,
    wokenAt: now,
    activeUntil: now + ACTIVE_MS,
    seenAt: 0,
    studio: null,
    facts: null,
    command: null,
    listedAt: 0,
    madeAt: 0,
    lookSeconds: LOOK_SECONDS.least,
    canListen: true,
    version: null,
    folders: null,
    install: null,
  };
  await storage.changeJson(computerKey(user), () => computer);
  await storage.remove(userKey(user, "computer-lists.json"));
  if (former) await forgetWake(former.id);
  logger.info("Computer linked");
  return { token: `${user.id}.${id}.${secret}` };
};

export const unlinkComputer = async (user: User) => {
  const computer = await findComputer(user);
  await storage.remove(computerKey(user), userKey(user, "computer-lists.json"));
  await leavePlace(user);
  if (computer) await forgetWake(computer.id);
};

// Token format: "<user id>.<computer id>.<secret>". Null when it does not fit the linked computer.
export const findByToken = async (header: string | null): Promise<{ user: User; computer: SavedComputer } | null> => {
  const [userId = "", id, secret = ""] = header?.replace(/^Bearer /, "").split(".") ?? [];
  const user = toUser(userId);
  const computer = user && (await findComputer(user));
  if (!computer || computer.id !== id || !safeEqual(hash(secret), computer.tokenHash)) return null;
  return { user, computer };
};

export const getComputer = async (user: User): Promise<SavedComputer> => {
  const computer = await findComputer(user);
  if (!computer) throw new ProviderError("No computer is linked. Link one on the page On your computer.");
  return computer;
};
