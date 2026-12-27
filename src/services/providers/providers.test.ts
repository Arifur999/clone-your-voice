import { describe, expect, it, vi } from "vitest";
import { PROVIDER_IDS, PROVIDERS, type Task } from "@/lib/providers/catalog";
import { PROVIDER_CLIENTS } from "./index";
import type { SpeechProvider } from "./provider.types";

vi.mock("server-only", () => ({}));

const METHODS: Record<Task, (keyof SpeechProvider)[]> = {
  speak: ["listVoices", "synthesize"],
  clone: ["cloneVoice", "deleteVoice"],
  transcribe: ["transcribe", "transcribeTimed"],
  translate: ["translate"],
  changeVoice: ["changeVoice"],
  soundEffects: ["makeSound"],
};

describe.each(PROVIDER_IDS)("%s", (id) => {
  it("can do exactly the tasks that the catalog lists", () => {
    const { tasks } = PROVIDERS[id];
    const promised = tasks.flatMap((task) => METHODS[task]);
    const written = Object.keys(PROVIDER_CLIENTS[id]).filter((method) => method !== "check" && method !== "readSample");
    expect(written.sort()).toEqual(promised.sort());
  });
});
