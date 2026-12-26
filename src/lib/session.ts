import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "voice_tts_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export interface SessionKeys {
  secret: string;
  // The user's password or its hash. It is part of the key, so a new password signs every
  // device of that user out.
  passwordKey: string;
}

const sign = (payload: string, { secret, passwordKey }: SessionKeys) =>
  createHmac("sha256", `${secret}:${passwordKey}`).update(payload).digest("hex");

const sha256 = (value: string) => createHash("sha256").update(value).digest();

// Hashing first gives both sides the same length, which timingSafeEqual requires.
export const safeEqual = (a: string, b: string) => timingSafeEqual(sha256(a), sha256(b));

// Token format: "<user id>.<expiry in ms>.<signature>".
export const createSessionToken = (userId: string, keys: SessionKeys, now = Date.now()) => {
  const payload = `${userId}.${now + SESSION_MAX_AGE_SECONDS * 1000}`;
  return `${payload}.${sign(payload, keys)}`;
};

// Not proof of anything yet: it only says whose keys to check the token with.
export const readClaimedUserId = (token: string | undefined) => token?.split(".")[0] ?? "";

export const isValidSessionToken = (token: string | undefined, keys: SessionKeys, now = Date.now()) => {
  const [userId, expiresAt, signature] = token?.split(".") ?? [];
  if (!userId || !expiresAt || !signature) return false;
  return safeEqual(signature, sign(`${userId}.${expiresAt}`, keys)) && Number(expiresAt) > now;
};
