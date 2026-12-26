import "server-only";
import { setTimeout as sleep } from "node:timers/promises";
import { toMp3 } from "@/services/ffmpeg.services";
import type { Connection } from "@/types/tts.types";
import { callUrl, jsonBody, ProviderError, readAudio, TIMEOUT_MS } from "./http";
import type { SpeechProvider } from "./provider.types";

// fal.ai hosts models from many companies behind one queue:
// https://fal.ai/docs/documentation/model-apis/inference/queue

const POLL_EVERY_MS = 1_500;
const MAX_WAIT_MS = 10 * 60_000;

// Uploaded voices and results are deleted from fal after an hour, and requests are not logged there.
const KEEP_ONE_HOUR = JSON.stringify({ expiration_duration_seconds: 3600 });
const PRIVACY_HEADERS = { "X-Fal-Store-IO": "0", "X-Fal-Object-Lifecycle-Preference": KEEP_ONE_HOUR };

interface QueueTicket {
  status_url: string;
  response_url: string;
}

const baseOf = ({ baseUrl }: Connection) => baseUrl.replace(/\/+$/, "");
const authOf = ({ apiKey }: Connection) => ({ Authorization: `Key ${apiKey}` });

// Files go to a sister address of the queue.
const createUpload = async (connection: Connection) => {
  const body = jsonBody({ content_type: "audio/mpeg", file_name: "voice.mp3" });
  const url = `${baseOf(connection).replace("//queue.fal.run", "//rest.fal.ai")}/storage/upload/initiate?storage_type=fal-cdn-v3`;
  const response = await callUrl(connection, url, {
    ...body,
    headers: { ...body.headers, ...authOf(connection), "X-Fal-Object-Lifecycle": KEEP_ONE_HOUR },
  });
  return (await response.json()) as { upload_url: string; file_url: string };
};

const upload = async (connection: Connection, mp3: Buffer) => {
  const { upload_url, file_url } = await createUpload(connection);
  await callUrl(connection, upload_url, {
    method: "PUT",
    headers: { "Content-Type": "audio/mpeg" },
    body: new Uint8Array(mp3),
    timeoutMs: TIMEOUT_MS.clone,
  });
  return file_url;
};

// Models name their result differently: { audio }, { audio_file } or { audio: [first, second] }.
const findAudioUrl = (result: Record<string, unknown>) => {
  const audio = result.audio ?? result.audio_file;
  const file = (Array.isArray(audio) ? audio[0] : audio) as { url?: string } | undefined;
  return file?.url;
};

const runModel = async (connection: Connection, modelId: string, input: object): Promise<Buffer> => {
  const { name } = connection;
  const body = jsonBody(input);
  const submitted = await callUrl(connection, `${baseOf(connection)}/${modelId}`, {
    ...body,
    headers: { ...body.headers, ...authOf(connection), ...PRIVACY_HEADERS },
  });
  const { status_url, response_url } = (await submitted.json()) as QueueTicket;

  // The key only goes to the address the user entered, whatever the answer says.
  const { origin } = new URL(connection.baseUrl);
  if ([status_url, response_url].some((url) => new URL(url).origin !== origin)) {
    throw new ProviderError({ key: "{api} answered with an unexpected address. Check the base URL.", values: { api: name } });
  }

  const startedAt = Date.now();
  for (;;) {
    const response = await callUrl(connection, status_url, { headers: authOf(connection) });
    const { status, error } = (await response.json()) as { status: string; error?: string };
    if (error) throw new ProviderError({ key: "{api} could not finish: {reason}", values: { api: name, reason: error } });
    if (status === "COMPLETED") break;
    if (Date.now() - startedAt > MAX_WAIT_MS) throw new ProviderError({ key: "{api} took too long to finish.", values: { api: name } });
    await sleep(POLL_EVERY_MS);
  }

  const result = await callUrl(connection, response_url, { headers: authOf(connection) });
  const audioUrl = findAudioUrl((await result.json()) as Record<string, unknown>);
  if (!audioUrl) throw new ProviderError({ key: "{api} sent no audio back. Try another model.", values: { api: name } });
  return toMp3(await readAudio(await callUrl(connection, audioUrl, { timeoutMs: TIMEOUT_MS.clone })));
};

export const falProvider: SpeechProvider = {
  async check(connection) {
    // Asking for an upload link costs nothing and needs a valid key.
    await createUpload(connection);
  },

  async changeVoice(connection, { modelId, recording, reference }) {
    const [source_audio_url, target_voice_audio_url] = await Promise.all([upload(connection, recording), upload(connection, reference)]);
    return runModel(connection, modelId, { source_audio_url, target_voice_audio_url });
  },

  async makeSound(connection, { modelId, prompt, seconds }) {
    return runModel(connection, modelId, { prompt, duration: seconds });
  },
};
