import { describe, expect, it } from "vitest";
import { TRANSLATORS } from "@/lib/i18n/text";
import { describeProviderError } from "./providerError";

describe("describeProviderError", () => {
  it.each([
    [401, { status: 401, message: "Invalid Token" }, "rejected the API key"],
    [402, { status: 402, message: "x" }, "not enough credit"],
    [403, { error_code: "quota_exceeded", message: "x" }, "not enough credit"],
    [429, { error: { code: "insufficient_quota", message: "x" } }, "not enough credit"],
    [429, null, "Try again in a minute"],
    [500, "not json", "problem on its side"],
    [503, "not json", "overloaded"],
    [403, { error_code: "plan_upgrade_required", message: "Upgrade to clone voices" }, "Upgrade to clone voices"],
    [400, { error: { message: "Unknown voice" } }, "Unknown voice"],
    [403, { code: "api_key_scope_forbidden", required_scope: "models:write", message: "This API key is missing required scope: models:write." }, "turn on models:write"],
    [404, { detail: "Not Found" }, "Not Found"],
    [422, { detail: [{ msg: "Prompt is too long" }] }, "Prompt is too long"],
    [422, { detail: [] }, "error 422"],
    [400, [{ error: { code: 400, message: "API key not valid. Please pass a valid API key." } }], "rejected the API key"],
  ])("%i %j", (status, body, expected) => {
    const message = TRANSLATORS.en(describeProviderError("My API", status, body));
    expect(message).toContain(expected);
    expect(message).toMatch(/^My API /);
  });

  it("says where to agree to a model's terms", () => {
    const refusal = { detail: { code: "model_licence_required", message: "Licence not accepted for a/b. Review and accept it in Model Catalogue.", models: [] } };
    expect(TRANSLATORS.en(describeProviderError("VoiceStudio", 403, refusal, true))).toContain("on the page On your computer");
  });

  it("says that a voice was deleted there", () => {
    const refusal = { error: { message: "There is no voice named 'p1'. GET /v1/audio/voices lists the saved voices", type: "invalid_request_error", param: "voice", code: "voice_not_found" }, detail: "There is no voice named 'p1'." };
    expect(describeProviderError("VoiceStudio", 400, refusal, true)).toBe("This voice is no longer in VoiceStudio. Choose another one.");
  });
});
