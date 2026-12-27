import "server-only";
import { z } from "@/lib/zod";
import type { SharedEntry } from "@/types/computer.types";
import type { User } from "@/types/user.types";
import { askComputer } from "./computerCalls.services";
import { ProviderError } from "./providers/http";

// Sound and video on the user's linked computer, in the folders that they chose there. The helper
// decides what may be seen (helper/SharedFiles.cs), and it can only read.

// Slow internet may need a while for one part of a file.
const TIMEOUT_MS = 100_000;

// Names go in the body and not in the address, because addresses end up in logs.
export const sharedPathSchema = z.object({ folder: z.string().regex(/^[0-9a-f]{12}$/), path: z.string().max(2_000) });
type SharedPath = z.infer<typeof sharedPathSchema>;

const listSchema = z.object({
  entries: z.array(z.object({ name: z.string(), isFolder: z.boolean(), bytes: z.number() })),
  // True when there are more than the helper tells.
  isCut: z.boolean(),
});

const ask = async (user: User, what: "list" | "read", wanted: SharedPath & { from?: number }) => {
  const response = await askComputer(user, `/shared/${what}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(wanted),
    timeoutMs: TIMEOUT_MS,
  });
  if (!response.ok) throw new ProviderError("This is no longer there. Go back and choose again.");
  return response;
};

export const listShared = async (user: User, wanted: SharedPath): Promise<{ entries: SharedEntry[]; isCut: boolean }> =>
  listSchema.parse(await (await ask(user, "list", wanted)).json());

// The next few megabytes of a file. Nothing when it is over.
export const readSharedPart = async (user: User, wanted: SharedPath & { from: number }) => (await ask(user, "read", wanted)).arrayBuffer();
