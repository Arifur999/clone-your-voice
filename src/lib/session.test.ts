import { describe, expect, it } from "vitest";
import { createSessionToken, isValidSessionToken, readClaimedUserId, safeEqual, SESSION_MAX_AGE_SECONDS } from "./session";

const keys = { secret: "s".repeat(32), passwordKey: "test-password" };
const now = 1_800_000_000_000;

describe("session token", () => {
  it("accepts its own token until it expires", () => {
    const token = createSessionToken("rahim", keys, now);
    expect(readClaimedUserId(token)).toBe("rahim");
    expect(isValidSessionToken(token, keys, now)).toBe(true);
    expect(isValidSessionToken(token, keys, now + SESSION_MAX_AGE_SECONDS * 1000)).toBe(false);
  });

  it("rejects a token whose expiry or user was edited", () => {
    const [userId, expiresAt, signature] = createSessionToken("rahim", keys, now).split(".");
    expect(isValidSessionToken(`${userId}.${now * 2}.${signature}`, keys, now)).toBe(false);
    expect(isValidSessionToken(`owner.${expiresAt}.${signature}`, keys, now)).toBe(false);
  });

  it("rejects every old token after the password changes", () => {
    const token = createSessionToken("rahim", keys, now);
    expect(isValidSessionToken(token, { ...keys, passwordKey: "new-password" }, now)).toBe(false);
  });

  it.each([undefined, "", "..", "abc", "123.", "a.b", ".9999999999999.abc"])("rejects malformed token %j", (token) => {
    expect(isValidSessionToken(token, keys, now)).toBe(false);
  });
});

describe("safeEqual", () => {
  it("compares strings of any length", () => {
    expect(safeEqual("same", "same")).toBe(true);
    expect(safeEqual("short", "much longer value")).toBe(false);
  });
});
