import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { TextKey } from "./i18n/text";
import { z } from "./zod";

export const PASSWORD_LENGTH = { min: 8, max: 200 };

// The two fields of a form where somebody chooses a password.
export const newPasswordFields = {
  password: z
    .string()
    .min(PASSWORD_LENGTH.min, "Use at least {minimum} characters." satisfies TextKey)
    .max(PASSWORD_LENGTH.max, "Use at most {maximum} characters." satisfies TextKey),
  repeated: z.string(),
};
export const isRepeatedRight = ({ password, repeated }: { password: string; repeated: string }) => password === repeated;
export const NOT_THE_SAME: TextKey = "The two passwords are not the same.";

// Slow on purpose (OWASP's scrypt settings), so a stolen users.json is hard to guess from.
const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const HASH_BYTES = 32;

const derive = async (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFC"), salt, HASH_BYTES, COST, (error, hash) => (error ? reject(error) : resolve(hash))),
  );

// Format: base64(salt) . base64(hash)
export const hashPassword = async (password: string) => {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}.${(await derive(password, salt)).toString("base64")}`;
};

// Pass null for a user who does not exist. It takes as long as a wrong password, so the time
// does not tell which names exist.
export const isRightPassword = async (password: string, stored: string | null) => {
  const [salt = "", hash = ""] = stored?.split(".") ?? [];
  const expected = Buffer.from(hash, "base64");
  const actual = await derive(password, Buffer.from(salt, "base64"));
  return expected.length === HASH_BYTES && timingSafeEqual(actual, expected);
};
