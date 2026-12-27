import { randomInt } from "node:crypto";

// Without the letters and digits that look alike: I and 1, O and 0.
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const LENGTH = 8;

export const makeLinkCode = () => {
  const code = Array.from({ length: LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join("");
  return `${code.slice(0, LENGTH / 2)}-${code.slice(LENGTH / 2)}`;
};

// The same for "abcd 2345" and "ABCD-2345", because people type it.
export const readLinkCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, "");
