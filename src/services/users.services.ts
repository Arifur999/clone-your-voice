import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { getEnv } from "@/env";
import { hashPassword, isRightPassword } from "@/lib/password";
import { createSessionToken, isValidSessionToken, readClaimedUserId, safeEqual } from "@/lib/session";
import { z } from "@/lib/zod";
import type { User, UserSummary } from "@/types/user.types";
import { recordUserRemoved } from "./budget.services";
import { leavePlace } from "./linkedComputer.services";
import { storage } from "./storage";
import { userKey } from "./userFolder";

// The owner signs in with APP_PASSWORD. Everyone else is in users.json. They make their own
// account, or the owner adds a name and sends the invite link where they choose a password.

const OWNER: User = { id: "owner", name: "admin", isOwner: true };
const INVITE_MS = 7 * 24 * 60 * 60 * 1000;
// Strangers can make accounts, and the list is read on every request.
const MAX_USERS = 200;

const storedUserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  // Null until the invite is accepted.
  passwordHash: z.string().nullable(),
  // Only the hash of the link's token is kept, so users.json does not contain working links.
  invite: z.object({ tokenHash: z.string(), expiresAt: z.number() }).nullable(),
});
type StoredUser = z.infer<typeof storedUserSchema>;

const USERS_KEY = "users.json";

const toUsers = (saved: unknown) => z.array(storedUserSchema).parse(saved ?? []);
const readUsers = async () => toUsers(await storage.readJson(USERS_KEY));

// `change` returns the new list, or null to leave it as it is.
const changeUsers = async (change: (users: StoredUser[]) => StoredUser[] | null): Promise<boolean> => {
  let isChanged = false;
  await storage.changeJson(USERS_KEY, (saved) => {
    const users = change(toUsers(saved));
    isChanged = users !== null;
    return users;
  });
  return isChanged;
};

// Names are compared without capitals, because people type them at the login.
export const toLoginName = (name: string) => name.normalize("NFC").trim().toLowerCase();
const hasName = (user: { name: string }, name: string) => toLoginName(user.name) === toLoginName(name);
const toUser = ({ id, name }: StoredUser): User => ({ id, name, isOwner: false });

// ---- Signing in

interface Account {
  user: User;
  passwordKey: string;
}

const findAccount = async (id: string): Promise<Account | null> => {
  if (id === OWNER.id) return { user: OWNER, passwordKey: getEnv().APP_PASSWORD };
  const stored = (await readUsers()).find((user) => user.id === id);
  return stored?.passwordHash ? { user: toUser(stored), passwordKey: stored.passwordHash } : null;
};

export const checkLogin = async (name: string, password: string): Promise<User | null> => {
  if (hasName(OWNER, name)) return safeEqual(password, getEnv().APP_PASSWORD) ? OWNER : null;
  const stored = (await readUsers()).find((user) => hasName(user, name));
  const isRight = await isRightPassword(password, stored?.passwordHash ?? null);
  return stored && isRight ? toUser(stored) : null;
};

export const createSession = async (user: User) => {
  const account = await findAccount(user.id);
  if (!account) throw new Error("No such user");
  return createSessionToken(user.id, { secret: getEnv().SESSION_SECRET, passwordKey: account.passwordKey });
};

export const findUserByToken = async (token: string | undefined): Promise<User | null> => {
  const account = await findAccount(readClaimedUserId(token));
  if (!account) return null;
  return isValidSessionToken(token, { secret: getEnv().SESSION_SECRET, passwordKey: account.passwordKey }) ? account.user : null;
};

// ---- Making an account

const isNameTaken = (users: StoredUser[], name: string) => [OWNER, ...users].some((user) => hasName(user, name));

export const createAccount = async (name: string, password: string): Promise<User | "taken" | "full"> => {
  const passwordHash = await hashPassword(password);
  const account = { id: randomUUID(), name, passwordHash, invite: null };
  let problem: "taken" | "full" | null = null;
  await changeUsers((users) => {
    if (isNameTaken(users, name)) problem = "taken";
    else problem = users.length >= MAX_USERS ? "full" : null;
    return problem ? null : [...users, account];
  });
  return problem ?? toUser(account);
};

// ---- Invites

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const createInvite = () => {
  const token = randomBytes(32).toString("base64url");
  return { token, invite: { tokenHash: hashToken(token), expiresAt: Date.now() + INVITE_MS } };
};

const hasInvite = ({ invite }: StoredUser, token: string) => invite !== null && invite.expiresAt > Date.now() && invite.tokenHash === hashToken(token);

// Null when the name is taken.
export const addUser = async (name: string): Promise<string | null> => {
  const { token, invite } = createInvite();
  const isAdded = await changeUsers((users) =>
    isNameTaken(users, name) ? null : [...users, { id: randomUUID(), name, passwordHash: null, invite }],
  );
  return isAdded ? token : null;
};

// Also how a forgotten password is replaced. The old one keeps working until the link is used.
export const renewInvite = async (id: string): Promise<string | null> => {
  const { token, invite } = createInvite();
  const isRenewed = await changeUsers((users) =>
    users.some((user) => user.id === id) ? users.map((user) => (user.id === id ? { ...user, invite } : user)) : null,
  );
  return isRenewed ? token : null;
};

export const findInvitedName = async (token: string): Promise<string | null> =>
  (await readUsers()).find((user) => hasInvite(user, token))?.name ?? null;

// Null when the link was used already or is too old.
export const acceptInvite = async (token: string, password: string): Promise<User | null> => {
  const passwordHash = await hashPassword(password);
  let accepted: User | null = null;
  await changeUsers((users) => {
    const invited = users.find((user) => hasInvite(user, token));
    accepted = invited ? toUser(invited) : null;
    if (!invited) return null;
    return users.map((user) => (user.id === invited.id ? { ...user, passwordHash, invite: null } : user));
  });
  return accepted;
};

// ---- Managing users

const statusOf = ({ passwordHash, invite }: StoredUser): UserSummary["status"] => {
  if (passwordHash) return "active";
  return invite && invite.expiresAt > Date.now() ? "invited" : "expired";
};

export const listUsers = async (): Promise<UserSummary[]> =>
  (await readUsers()).map((user) => ({ id: user.id, name: user.name, status: statusOf(user) }));

// Deletes everything the user saved in the app. The login goes first, so nothing new is added.
export const removeUser = async (id: string) => {
  const user = (await readUsers()).find((item) => item.id === id);
  if (!user) return;
  await changeUsers((users) => users.filter((item) => item.id !== id));
  await storage.removeFolder(userKey(toUser(user)));
  await recordUserRemoved(toUser(user));
  await leavePlace(toUser(user));
};
