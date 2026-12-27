import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import { proxy } from "./proxy";

const findUserByToken = vi.hoisted(() => vi.fn());
vi.mock("@/services/users.services", () => ({ findUserByToken }));

const SITE = "https://voice.example";
const WINDOWS_APP = { "sec-ch-ua": '"Chromium";v="143", "Microsoft Edge WebView2";v="143", "Not A(Brand";v="24"' };

// Where somebody lands who opens a page: the page itself, or the one they are sent to.
const open = async (page: string, headers: Record<string, string> = {}) => {
  const answer = await proxy(new NextRequest(`${SITE}${page}`, { headers }));
  return answer.headers.get("location")?.replace(SITE, "") ?? (answer.status === 200 ? page : answer.status);
};

it("shows a stranger what the app is, and asks everybody else to sign in", async () => {
  findUserByToken.mockResolvedValue(null);
  expect(await open("/")).toBe("/welcome");
  expect(await open("/", WINDOWS_APP)).toBe("/login");
  expect(await open("/voices")).toBe("/login?next=%2Fvoices");
  expect(await open("/voices", WINDOWS_APP)).toBe("/login?next=%2Fvoices");
  expect(await open("/api/computer")).toBe(401);
});

it("keeps the welcome page and the terms open for everyone", async () => {
  for (const user of [null, { mustAgree: false }, { mustAgree: true }]) {
    findUserByToken.mockResolvedValue(user);
    expect(await open("/welcome")).toBe("/welcome");
    expect(await open("/terms")).toBe("/terms");
  }
});

it("opens the app for who is signed in, after the terms", async () => {
  findUserByToken.mockResolvedValue({ mustAgree: false });
  expect(await open("/")).toBe("/");
  expect(await open("/login")).toBe("/");
  findUserByToken.mockResolvedValue({ mustAgree: true });
  expect(await open("/")).toBe("/agree");
});
