import { beforeEach, describe, expect, it, vi } from "vitest";
import { getUser } from "@/lib/auth";
import { z } from "@/lib/zod";
import { ProviderError } from "@/services/providers";
import type { ActionResult } from "@/types/tts.types";
import { runAction } from "./runAction";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ getUser: vi.fn() }));
vi.mock("@/services/providers", () => ({ ProviderError: class extends Error {
    constructor(readonly text: unknown) {
      super();
    }
  },
 }));

const user = { id: "owner", name: "admin", isOwner: true };
const schema = z.object({ name: z.string().min(1, "Give this API a name.") });
const success = async (): Promise<ActionResult> => ({ status: "success", message: "Audio ready" });

describe("runAction", () => {
  beforeEach(() => vi.mocked(getUser).mockResolvedValue(user));

  it("does nothing for a signed-out visitor", async () => {
    vi.mocked(getUser).mockResolvedValue(null);
    const run = vi.fn(success);
    expect(await runAction(schema, { name: "a" }, "The API could not be saved.", run)).toMatchObject({ status: "error" });
    expect(run).not.toHaveBeenCalled();
  });

  it("does nothing for somebody who still has to agree to the terms", async () => {
    vi.mocked(getUser).mockResolvedValue({ id: "a", name: "Rahim", isOwner: false, mustAgree: true });
    const run = vi.fn(success);
    expect(await runAction(schema, { name: "a" }, "The API could not be saved.", run)).toMatchObject({ status: "error" });
    expect(run).not.toHaveBeenCalled();
  });

  it("does not run with invalid input, and says what is wrong", async () => {
    const run = vi.fn(success);
    expect(await runAction(schema, { name: "" }, "The API could not be saved.", run)).toMatchObject({ status: "error", message: { key: "Give this API a name." } });
    expect(run).not.toHaveBeenCalled();
  });

  it("tells the action who is asking, and returns its result", async () => {
    const run = vi.fn(success);
    expect(await runAction(schema, { name: "a" }, "The API could not be saved.", run)).toEqual({ status: "success", message: "Audio ready" });
    expect(run).toHaveBeenCalledWith({ name: "a" }, user);
  });

  it("shows provider errors but hides the details of unexpected ones", async () => {
    const noCredit = { key: "{api} says there is not enough credit for this.", values: { api: "Fish" } } as const;
    const throwing = (error: Error) => runAction(schema, { name: "a" }, "The API could not be saved.", () => Promise.reject(error));
    expect((await throwing(new ProviderError(noCredit))).message).toBe(noCredit);
    expect((await throwing(new Error("secret path C:/x"))).message).toBe("The API could not be saved.");
  });
});
