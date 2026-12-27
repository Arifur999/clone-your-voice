import { afterEach, expect, it, vi } from "vitest";
import { startUploadAction } from "@/app/_actions/upload.actions";
import type { ActionResult } from "@/types/tts.types";
import { sendForm } from "./sendForm";

vi.mock("./limits", async (load) => ({ ...(await load<object>()), IS_CLOUD: true }));
vi.mock("@/app/_actions/upload.actions", () => ({
  startUploadAction: vi.fn(async () => ({ status: "success", message: "", data: { id: "the-id", url: "https://blob.test/put" } })),
}));

const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
vi.stubGlobal("fetch", fetchMock);
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

const action = vi.fn(async (): Promise<ActionResult> => ({ status: "success", message: "Audio ready" }));
const formWith = (file: File) => {
  const form = new FormData();
  form.set("audio", file);
  form.set("language", "bn");
  return form;
};
const sentFields = () => Object.fromEntries((action.mock.calls as unknown as [FormData][]).at(-1)![0]);
const big = () => new File([new Uint8Array(5_000_000)], "big.mp4", { type: "video/mp4" });

it("sends a small file with the form", async () => {
  await sendForm(action, formWith(new File(["abc"], "small.mp3")));
  expect(startUploadAction).not.toHaveBeenCalled();
  expect(sentFields().audio).toBeInstanceOf(File);
});

it("uploads a big file once, and then only says which one it is", async () => {
  const file = big();
  await sendForm(action, formWith(file));
  await sendForm(action, formWith(file));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(sentFields()).toEqual({ language: "bn", "uploaded:audio": JSON.stringify({ id: "the-id", name: "big.mp4", type: "video/mp4" }) });
});

it("uploads it again when the first one may be gone soon", async () => {
  const file = big();
  await sendForm(action, formWith(file));
  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 13 * 60 * 60_000 });
  await sendForm(action, formWith(file));
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("does not run the action when the upload fails", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));
  expect(await sendForm(action, formWith(big()))).toMatchObject({ status: "error", message: expect.stringContaining("could not be uploaded") });
  expect(action).not.toHaveBeenCalled();
});
