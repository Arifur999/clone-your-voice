import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "./secretBox";

describe("secretBox", () => {
  it("gives the text back with the same secret", () => {
    const box = encryptSecret("test-key-123", "secret");
    expect(box).not.toContain("test-key-123");
    expect(decryptSecret(box, "secret")).toBe("test-key-123");
  });

  it("handles an empty key", () => {
    expect(decryptSecret(encryptSecret("", "secret"), "secret")).toBe("");
  });

  it("returns null for another secret, edited or broken text", () => {
    const box = encryptSecret("test-key-123", "secret");
    const [iv, tag] = box.split(".");
    expect(decryptSecret(box, "other")).toBeNull();
    expect(decryptSecret(`${iv}.${tag}.${Buffer.from("changed").toString("base64")}`, "secret")).toBeNull();
    expect(decryptSecret("nonsense", "secret")).toBeNull();
  });
});
