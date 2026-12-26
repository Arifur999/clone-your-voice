import { beforeEach, describe, expect, it, vi } from "vitest";
import { getUser } from "@/lib/auth";
import { z } from "@/lib/zod";
import { ProviderError } from "@/services/providers";
import { runAction } from "./runAction";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ getUser: vi.fn() }));
vi.mock("@/services/providers", () => ({ ProviderError: class extends Error {} }));

const user = { id: "owner", name: "admin", isOwner: true };
const schema = z.object({ name: z.string().min(1, "Give it a name.") });
const success = async () => ({ status: "success" as const, message: "Done" });

describe("runAction", () => {
  beforeEach(() => vi.mocked(getUser).mockResolvedValue(user));

  it("does nothing for a signed-out visitor", async () => {
    vi.mocked(getUser).mockResolvedValue(null);
    const run = vi.fn(success);
    expect(await runAction(schema, { name: "a" }, "Failed.", run)).toMatchObject({ status: "error" });
    expect(run).not.toHaveBeenCalled();
  });

  it("does not run with invalid input, and says what is wrong", async () => {
    const run = vi.fn(success);
    expect(await runAction(schema, { name: "" }, "Failed.", run)).toEqual({ status: "error", message: "Give it a name." });
    expect(run).not.toHaveBeenCalled();
  });

  it("tells the action who is asking, and returns its result", async () => {
    const run = vi.fn(success);
    expect(await runAction(schema, { name: "a" }, "Failed.", run)).toEqual({ status: "success", message: "Done" });
    expect(run).toHaveBeenCalledWith({ name: "a" }, user);
  });

  it("shows provider errors but hides the details of unexpected ones", async () => {
    const throwing = (error: Error) => runAction(schema, { name: "a" }, "Failed.", () => Promise.reject(error));
    expect((await throwing(new ProviderError("No credit."))).message).toBe("No credit.");
    expect((await throwing(new Error("secret path C:/x"))).message).toBe("Failed.");
  });
});
