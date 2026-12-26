import "server-only";
import { z } from "@/lib/zod";
import type { User } from "@/types/user.types";

// Everything a user saves is in their own folder. The owner's is the top one, where it was
// before the app had users.
export const userKey = (user: User, ...names: string[]) => [...(user.isOwner ? [] : ["users", z.uuid().parse(user.id)]), ...names].join("/");
