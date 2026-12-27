import "server-only";
import { IS_CLOUD } from "@/lib/limits";
import { z } from "@/lib/zod";
import type { User } from "@/types/user.types";
import { ProviderError } from "./providers/http";
import { storage } from "./storage";

// Vercel Blob is free up to 1 GB and 2,000 saved files a month. Past that it stops working for
// 30 days, for everyone. So the app stops earlier by itself, and keeps a part for the owner.
// On your own computer there is no limit.

const MB = 1024 * 1024;
const EACH_USER = { files: 200, bytes: 100 * MB };
const ALL_USERS = { files: 1_400, bytes: 600 * MB };
const EVERYONE = { files: 1_900, bytes: 850 * MB };

const KEY = "usage.json";
const perUser = z.record(z.string(), z.number()).default({});
// `files` counts what was saved this month, also when it is deleted again. `bytes` is what is
// there now.
const usageSchema = z.object({ month: z.string(), files: perUser, bytes: perUser });
type Usage = z.infer<typeof usageSchema>;

const thisMonth = () => new Date().toISOString().slice(0, 7);

const toUsage = (saved: unknown): Usage => {
  const usage = usageSchema.safeParse(saved).data ?? { month: "", files: {}, bytes: {} };
  return usage.month === thisMonth() ? usage : { ...usage, month: thisMonth(), files: {} };
};

const total = (counts: Record<string, number>, isCounted: (id: string) => boolean = () => true) =>
  Object.entries(counts).reduce((sum, [id, count]) => (isCounted(id) ? sum + count : sum), 0);

// Called before a user's API is paid, so nothing is made that cannot be saved.
export const assertRoom = async (user: User) => {
  if (!IS_CLOUD) return;
  const { files, bytes } = toUsage(await storage.readJson(KEY));

  if (!user.isOwner) {
    if ((bytes[user.id] ?? 0) >= EACH_USER.bytes) {
      throw new ProviderError({ key: "Your {megabytes} MB here is full. Download and delete some audio first.", values: { megabytes: EACH_USER.bytes / MB } });
    }
    if ((files[user.id] ?? 0) >= EACH_USER.files) {
      throw new ProviderError({ key: "You reached this month's limit of {count} files. It starts again next month.", values: { count: EACH_USER.files } });
    }
  }
  const isCounted = (id: string) => user.isOwner || id !== "owner";
  const limit = user.isOwner ? EVERYONE : ALL_USERS;
  if (total(bytes, isCounted) >= limit.bytes) throw new ProviderError("The storage of this app is full. Delete some audio, or ask the owner.");
  if (total(files, isCounted) >= limit.files) throw new ProviderError("This app saved as many files as it may this month. It starts again next month.");
};

const change = async (user: User, more: { files: number; bytes: number }) => {
  if (!IS_CLOUD) return;
  await storage.changeJson(KEY, (saved) => {
    const { month, files, bytes } = toUsage(saved);
    return {
      month,
      files: { ...files, [user.id]: (files[user.id] ?? 0) + more.files },
      bytes: { ...bytes, [user.id]: Math.max(0, (bytes[user.id] ?? 0) + more.bytes) },
    };
  });
};

export const recordSave = change;

export const recordRemoval = async (user: User, bytes: number) => change(user, { files: 0, bytes: -bytes });

// The files stay counted, because they were saved this month, but no longer under this user's id.
const REMOVED = "removed";

export const recordUserRemoved = async (user: User) => {
  if (!IS_CLOUD) return;
  await storage.changeJson(KEY, (saved) => {
    const { month, files, bytes } = toUsage(saved);
    const { [user.id]: saves = 0, ...otherFiles } = files;
    const { [user.id]: _space, ...otherBytes } = bytes;
    return { month, files: { ...otherFiles, [REMOVED]: (files[REMOVED] ?? 0) + saves }, bytes: otherBytes };
  });
};
