import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AGREE_FIELD } from "@/lib/agreeField";
import { NEXT_PAGE } from "@/lib/nextPage";
import { checkLogin, createAccount } from "@/services/users.services";
import { loginAction } from "./login/_action";
import { signUpAction } from "./signup/_action";

const { env } = vi.hoisted(() => ({ env: { DATA_DIR: "" } }));
vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ getEnv: () => env }));
vi.mock("@/lib/auth", () => ({ startSession: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`to ${url}`);
  },
}));
// Without the real passwords, which are slow to check on purpose.
vi.mock("@/services/users.services", () => ({ checkLogin: vi.fn(), createAccount: vi.fn() }));

const RAHIM = { id: "1", name: "Rahim", isOwner: false };
beforeEach(async () => {
  env.DATA_DIR = await mkdtemp(path.join(tmpdir(), "voice-tts-test-"));
  vi.mocked(createAccount).mockReset().mockResolvedValue(RAHIM);
});
afterEach(async () => rm(env.DATA_DIR, { recursive: true, force: true }));

const formWith = (values: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(values)) form.set(name, value);
  return form;
};
const PASSWORD = "a long password";
const signUp = async (name: string) => signUpAction(null, formWith({ name, password: PASSWORD, repeated: PASSWORD, [AGREE_FIELD]: "on" }));

it("lets somebody look for a free name without using up the accounts of the day", async () => {
  for (let i = 0; i < 6; i += 1) {
    vi.mocked(createAccount).mockResolvedValueOnce("taken");
    expect(await signUp("Rahim")).toBe("That name is taken. Choose another.");
  }
  for (const name of ["Rahim 2", "Karim", "Salma", "Jamal", "Nila"]) await expect(signUp(name)).rejects.toThrow("to /");
  expect(await signUp("Mitu")).toBe("Too many new accounts from here today. Try again tomorrow.");
});

it("stops somebody who tries out many names", async () => {
  vi.mocked(createAccount).mockResolvedValue("taken");
  for (let i = 0; i < 20; i += 1) await signUp("Rahim");
  expect(await signUp("Rahim")).toBe("Too many tries. Wait 10 minutes.");
});

it("goes to the page that was wanted, after the terms when they are new", async () => {
  vi.mocked(checkLogin).mockResolvedValue(RAHIM);
  const login = async (next: string) => loginAction(null, formWith({ name: "Rahim", password: PASSWORD, [NEXT_PAGE]: next }));
  await expect(login("/voices")).rejects.toThrow(/^to \/voices$/);

  vi.mocked(checkLogin).mockResolvedValue({ ...RAHIM, mustAgree: true });
  await expect(login("/local/model")).rejects.toThrow("to /agree?next=%2Flocal%2Fmodel");
  await expect(login("https://example.com")).rejects.toThrow("to /agree?next=%2F");
});
