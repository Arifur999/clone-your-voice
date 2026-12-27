import "server-only";
import type { AppText } from "@/lib/i18n/text";
import { IS_CLOUD } from "@/lib/limits";
import { LISTENING_MODELS, LOCAL_MODELS, VOICE_STUDIO } from "@/lib/local/models";
import type { ModelState, Studio } from "@/lib/local/studio";
import type { Connection } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { findConnection, mayUseLocalApis, saveConnection } from "./connections.services";
import { putModelFirst, saveLists } from "./computerLists.services";
import { connectComputer } from "./computerStudio.services";
import { ProviderError, providerMethod } from "./providers";
import { callProvider, jsonBody } from "./providers/http";

// Shows and changes what VoiceStudio has downloaded, for the page "On your computer". Its
// routes: https://github.com/debpalash/VoiceStudio/tree/main/backend/api/routers

const PROVIDER = "voicestudio";
// This one has weights of its own, in several sizes. VoiceStudio picks the size for the computer.
const GGUF = "omnivoice-gguf";
// It loads every engine before it can list them, which takes a while the first time.
const LIST_TIMEOUT_MS = 90_000;

export const canUseStudio = (user: User) => !IS_CLOUD && mayUseLocalApis(user);

// VoiceStudio next to this app, or else the one on the computer that the user linked.
const connectStudio = async (user: User): Promise<Connection> => {
  if (!canUseStudio(user)) {
    const linked = await connectComputer(user);
    if (linked) return linked;
    throw new ProviderError("No computer is linked. Link one on the page On your computer.");
  }
  const saved = await findConnection(user, PROVIDER);
  return (
    saved ?? {
      id: "",
      name: "VoiceStudio",
      provider: PROVIDER,
      baseUrl: VOICE_STUDIO.url,
      apiKey: "",
      models: [],
      voices: [],
      transcribeModel: "",
      translateModel: "",
      isLocalAllowed: true,
    }
  );
};

interface Engine {
  id: string;
  available: boolean;
  reason?: string | null;
  one_click_install?: boolean;
  routing_status?: string;
  routing_reason?: string | null;
}

interface Weights {
  repo_id: string;
  role: string;
  engines?: string[];
  installed: boolean;
  supported?: boolean;
  curated?: boolean;
}

interface Download {
  repo_id: string;
  state: "downloading" | "cancelling" | "failed";
  bytes_done?: number;
  total_bytes?: number | null;
  error?: string;
}

interface GgufSizes {
  options: { selected: boolean; installed: boolean }[];
  download: { state: string; bytes_done?: number; bytes_total?: number; error?: string | null };
}

interface EngineSetup {
  job: { state: string; error?: string | null; weights_progress?: { pct?: number } | null } | null;
}

const ask = async <T>(connection: Connection, path: string) => (await (await callProvider(connection, path, { timeoutMs: LIST_TIMEOUT_MS })).json()) as T;

const percentOf = (done = 0, total?: number | null) => (total ? Math.min(99, Math.floor((done / total) * 100)) : null);
const says = (reason: string | null | undefined): AppText => ({ key: "VoiceStudio says: {reason}", values: { reason: reason || "unknown error" } });

const stateOfWeights = (weights: Weights | undefined, downloads: Download[]): ModelState => {
  if (!weights) return { step: "blocked", reason: "Your VoiceStudio does not know this model. Update it." };
  if (weights.installed) return { step: "ready" };
  const download = downloads.find(({ repo_id }) => repo_id === weights.repo_id);
  if (download?.state === "failed") return { step: "failed", reason: says(download.error) };
  return download ? { step: "downloading", percent: percentOf(download.bytes_done, download.total_bytes) } : { step: "download" };
};

const stateOfGguf = ({ options, download }: GgufSizes): ModelState => {
  if (options.some(({ selected, installed }) => selected && installed)) return { step: "ready" };
  if (download.state === "running") return { step: "downloading", percent: percentOf(download.bytes_done, download.bytes_total) };
  return download.state === "failed" ? { step: "failed", reason: says(download.error) } : { step: "download" };
};

const stateOfSetup = ({ job }: EngineSetup): ModelState => {
  if (job?.state === "running") return { step: "downloading", percent: job.weights_progress?.pct ? Math.floor(job.weights_progress.pct * 100) : null };
  return job?.state === "failed" ? { step: "failed", reason: says(job.error) } : { step: "download" };
};

// The weights of an engine. Some engines fetch their own the first time they speak.
const weightsOf = (engineId: string, weights: Weights[]) => {
  const own = weights.filter(({ role, engines, supported }) => role === "TTS" && supported !== false && engines?.includes(engineId));
  return own.find(({ installed }) => installed) ?? own.find(({ curated }) => curated) ?? own[0];
};

const stateOfEngine = async (connection: Connection, engine: Engine | undefined, weights: Weights[], downloads: Download[], gguf: GgufSizes | null): Promise<ModelState> => {
  if (!engine) return stateOfWeights(undefined, downloads);
  if (engine.routing_status === "unavailable") return { step: "blocked", reason: says(engine.routing_reason) };
  if (!engine.available) {
    if (engine.one_click_install) return stateOfSetup(await ask(connection, `/engines/sidecar/${engine.id}/install/status`));
    return { step: "blocked", reason: { key: "Set this one up inside VoiceStudio, under Model Catalogue. It says: {reason}", values: { reason: engine.reason || "-" } } };
  }
  if (engine.id === GGUF && gguf) return stateOfGguf(gguf);
  const own = weightsOf(engine.id, weights);
  return own ? stateOfWeights(own, downloads) : { step: "ready" };
};

const readLists = async (connection: Connection) => {
  const [{ backends }, { models }, { jobs }, gguf] = await Promise.all([
    ask<{ backends: Engine[] }>(connection, "/engines/tts"),
    ask<{ models: Weights[] }>(connection, "/models"),
    ask<{ jobs: Download[] }>(connection, "/models/install/status"),
    // Missing on an old Mac.
    ask<GgufSizes>(connection, `/engines/${GGUF}/quants`).catch(() => null),
  ]);
  return { engines: backends, weights: models, downloads: jobs, gguf };
};

export const readStudio = async (user: User): Promise<Studio> => {
  const connection = await connectStudio(user);
  try {
    // Answers at once, so a VoiceStudio that is not running is not waited for. A linked computer
    // has already told whether it runs, and every question to it takes a while.
    if (!connection.relay) await callProvider(connection, "/profiles");
    const { engines, weights, downloads, gguf } = await readLists(connection);
    const states = await Promise.all(
      LOCAL_MODELS.map(async ({ id }) => [id, await stateOfEngine(connection, engines.find((engine) => engine.id === id), weights, downloads, gguf)] as const),
    );
    return {
      isRunning: true,
      models: Object.fromEntries(states),
      listening: Object.fromEntries(Object.values(LISTENING_MODELS).map(({ id }) => [id, stateOfWeights(weights.find(({ repo_id }) => repo_id === id), downloads)])),
      canListen: weights.some(({ role, installed }) => role === "ASR" && installed),
      inUse: connection.models,
    };
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    return { isRunning: false, reason: error.text };
  }
};

const installWeights = async (connection: Connection, repoId: string) => {
  await callProvider(connection, "/models/install", { ...jsonBody({ repo_id: repoId }), timeoutMs: LIST_TIMEOUT_MS });
};

// Starts the download and answers at once. VoiceStudio goes on by itself.
export const downloadModel = async (user: User, modelId: string) => {
  const connection = await connectStudio(user);
  const { engines, weights } = await readLists(connection);
  const engine = engines.find(({ id }) => id === modelId);
  if (engine && !engine.available) {
    await callProvider(connection, `/engines/sidecar/${modelId}/install`, { method: "POST", timeoutMs: LIST_TIMEOUT_MS });
  } else if (modelId === GGUF) {
    await callProvider(connection, `/engines/${GGUF}/quants/download`, { ...jsonBody({}), timeoutMs: LIST_TIMEOUT_MS });
  } else {
    const own = weightsOf(modelId, weights);
    if (!own) throw new ProviderError("Your VoiceStudio does not know this model. Update it.");
    await installWeights(connection, own.repo_id);
  }
};

export const downloadListeningModel = async (user: User, modelId: string) => installWeights(await connectStudio(user), modelId);

// Makes a downloaded model the one VoiceStudio speaks with, and adds it to the app's own lists.
export const startUsingModel = async (user: User, modelId: string) => {
  const studio = await connectStudio(user);
  await callProvider(studio, "/engines/select", { ...jsonBody({ family: "tts", backend_id: modelId }), timeoutMs: LIST_TIMEOUT_MS });
  if (studio.relay) return putModelFirst(user, modelId);
  const { id, isLocalAllowed, ...connection } = studio;
  await saveConnection(user, { ...connection, id: id || undefined, models: [modelId, ...connection.models.filter((other) => other !== modelId)] });
};

// Remembers what a linked computer can speak with.
export const refreshLists = async (user: User) => {
  const connection = await connectStudio(user);
  const studio = await readStudio(user);
  if (!connection.relay || !studio.isRunning) return;
  const ready = LOCAL_MODELS.filter(({ id }) => studio.models[id]?.step === "ready").map(({ id }) => id);
  const voices = await providerMethod(connection, "listVoices")({ ...connection, models: ready });
  await saveLists(user, { ready, voices, canListen: studio.canListen });
};
