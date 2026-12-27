import { expect, it } from "vitest";
import { modelName } from "./catalog";

it("knows how a model is called, also one on a computer", () => {
  expect(modelName("s3-pro-free")).toBe("S3 Pro Free");
  expect(modelName("omnivoice-gguf")).toBe("OmniVoice GGUF");
  // VoiceStudio and OpenAI both use this one.
  expect(modelName("tts-1")).toBe("tts-1");
  expect(modelName("a-model-that-the-user-typed")).toBe("a-model-that-the-user-typed");
});
