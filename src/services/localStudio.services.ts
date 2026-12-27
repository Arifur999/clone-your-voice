import "server-only";
import type { AppText } from "@/lib/i18n/text";
import { IS_CLOUD } from "@/lib/limits";
import { LISTENING_MODELS, LOCAL_MODELS, localModel, VOICE_STUDIO, type LocalModel } from "@/lib/local/models";
import type { FileState, ModelState, ModelTerms, OtherModel, Studio } from "@/lib/local/studio";
import type { Connection } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { findConnection, mayUseLocalApis, saveConnection } from "./connections.services";
import { putModelFirst, removeModels, saveLists } from "./computerLists.services";
import { connectComputer } from "./computerStudio.services";
import { ProviderError, providerMethod } from "./providers";
import { callProvider, jsonBody } from "./providers/http";
import { chooseListeningRequest, findListeningModel } from "./providers/voicestudio";

// Shows and changes what VoiceStudio has downloaded, for the page "On your computer". Its
// routes: https://github.com/debpalash/VoiceStudio/tree/main/backend/api/routers

const PROVIDER = "voicestudio";
// This one has weights of its own, in several sizes. VoiceStudio picks the size for the computer.
const GGUF = "omnivoice-gguf";
// These speak through one program, audio.cpp, which VoiceStudio fetches apart from their weights.
const AUDIO_CPP = ["audiocpp", "audiocpp-dots", "audiocpp-drama3"];
const AUDIO_CPP_SETUP = "/engines/audiocpp/runtime/install";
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
  docs_url?: string | null;
}

interface TermsInfo {
  credit?: string | null;
  source_url?: string | null;
}

interface Acceptance {
  license?: string | null;
  category: string;
  required: boolean;
  accepted: boolean;
  fingerprint: string;
}

interface Weights {
  repo_id: string;
  label?: string;
  size_gb?: number;
  role: string;
  engines?: string[];
  installed: boolean;
  supported?: boolean;
  curated?: boolean;
  license_info?: TermsInfo;
  license_acceptance?: Acceptance;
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
  installed?: boolean;
  job: { state: string; error?: string | null; weights_progress?: { pct?: number } | null } | null;
}

interface AudioCppSetup {
  // False where nobody publishes it.
  supported: boolean;
  installed: boolean;
  job: { state: "idle" | "running" | "done" | "error"; error?: string | null };
}

const ask = async <T>(connection: Connection, path: string) => (await (await callProvider(connection, path, { timeoutMs: LIST_TIMEOUT_MS })).json()) as T;

const percentOf = (done = 0, total?: number | null) => (total ? Math.min(99, Math.floor((done / total) * 100)) : null);
const says = (reason: string | null | undefined): AppText => ({ key: "VoiceStudio says: {reason}", values: { reason: reason || "unknown error" } });

const stateOfWeights = (weights: Weights, downloads: Download[]): FileState => {
  if (weights.installed) return { step: "ready", canDelete: true };
  const download = downloads.find(({ repo_id }) => repo_id === weights.repo_id);
  if (!download) return { step: "download" };
  if (download.state === "failed") return { step: "failed", reason: says(download.error) };
  return { step: "downloading", percent: percentOf(download.bytes_done, download.total_bytes), canCancel: download.state === "downloading" };
};

const UNKNOWN_MODEL = { step: "blocked", reason: "Your VoiceStudio does not know this model. Update it." } satisfies ModelState;

const stateOfGguf = ({ options, download }: GgufSizes): FileState => {
  if (options.some(({ selected, installed }) => selected && installed)) return { step: "ready" };
  if (download.state === "running") return { step: "downloading", percent: percentOf(download.bytes_done, download.bytes_total) };
  return download.state === "failed" ? { step: "failed", reason: says(download.error) } : { step: "download" };
};

const stateOfSetup = ({ job }: EngineSetup): FileState => {
  if (job?.state === "running") return { step: "downloading", percent: job.weights_progress?.pct ? Math.floor(job.weights_progress.pct * 100) : null };
  return job?.state === "failed" ? { step: "failed", reason: says(job.error) } : { step: "download" };
};

// The program and the weights are two downloads, and the page shows them as one.
const stateOfAudioCpp = ({ installed, job }: AudioCppSetup, weights: FileState): FileState => {
  if (weights.step === "failed") return weights;
  if (!installed && job.state === "error") return { step: "failed", reason: says(job.error) };
  if (weights.step === "downloading") return weights;
  if (!installed && job.state === "running") return { step: "downloading", percent: null };
  return installed ? weights : { step: "download" };
};

const setUpThere = ({ reason, docs_url }: Engine, files?: FileState): ModelState => ({
  step: "blocked",
  // It becomes a link, so nothing but VoiceStudio's own pages.
  ...(docs_url?.startsWith(`${VOICE_STUDIO.site}/`)
    ? { reason: "This one only speaks after a few steps by hand, which its guide lists.", guide: docs_url }
    : { reason: { key: "This one needs a few steps by hand. VoiceStudio says: {reason}", values: { reason: reason || "-" } } }),
  ...(files && { files }),
});

// The weights of an engine. Some engines fetch their own the first time they speak.
const weightsOf = (engineId: string, weights: Weights[]) => {
  const own = weights.filter(({ role, engines, supported }) => role === "TTS" && supported !== false && engines?.includes(engineId));
  return own.find(({ installed }) => installed) ?? own.find(({ curated }) => curated) ?? own[0];
};

interface Lists {
  engines: Engine[];
  weights: Weights[];
  downloads: Download[];
  gguf: GgufSizes | null;
  audioCpp: AudioCppSetup | null;
}

const stateOfModel = async (connection: Connection, modelId: string, { engines, weights, downloads, gguf, audioCpp }: Lists, hasTerms: boolean): Promise<ModelState> => {
  const engine = engines.find(({ id }) => id === modelId);
  if (!engine) return UNKNOWN_MODEL;
  if (engine.routing_status === "unavailable") return { step: "blocked", reason: says(engine.routing_reason) };
  const own = weightsOf(engine.id, weights);
  if (!engine.available) {
    const files = own && stateOfWeights(own, downloads);
    if (files && audioCpp?.supported && AUDIO_CPP.includes(engine.id)) {
      const state = stateOfAudioCpp(audioCpp, files);
      return state.step === "ready" ? setUpThere(engine) : state;
    }
    if (!engine.one_click_install) return setUpThere(engine, files);
    const setup = await ask<EngineSetup>(connection, `/engines/sidecar/${engine.id}/install/status`);
    if (!setup.installed) return stateOfSetup(setup);
    // It is there. If it only waits for somebody to agree to its terms, that can happen here.
    return hasTerms ? { step: "ready" } : setUpThere(engine);
  }
  if (engine.id === GGUF && gguf) return stateOfGguf(gguf);
  return own ? stateOfWeights(own, downloads) : { step: "ready", canDelete: engine.one_click_install };
};

// Not every model has terms to agree to, and an older VoiceStudio does not know about them.
const readTerms = async (connection: Connection, { id, termsId, license, isCommercialAllowed }: LocalModel, weights: Weights[]): Promise<ModelTerms | null> => {
  const own = weightsOf(id, weights);
  const { info, acceptance } = termsId
    ? await ask<{ info?: TermsInfo; acceptance?: Acceptance }>(connection, `/models/licenses/details/${termsId}`).catch(() => ({ info: undefined, acceptance: undefined }))
    : { info: own?.license_info, acceptance: own?.license_acceptance };
  const terms = toTerms(info, acceptance, isCommercialAllowed);
  // Only of a few models it knows more than a short code from the model's page.
  return terms && !termsId ? { ...terms, license } : terms;
};

const toTerms = (info: TermsInfo | undefined, acceptance: Acceptance | undefined, isCommercialAllowed: boolean): ModelTerms | null => {
  if (!acceptance?.required || acceptance.accepted) return null;
  const { category, fingerprint, license } = acceptance;
  return {
    fingerprint,
    kind: category === "noncommercial" || !isCommercialAllowed ? "noncommercial" : category === "conditions" ? "conditions" : "unknown",
    license: license || "-",
    // Often only the address of the model, "maker/model".
    maker: info?.credit?.replace(/^([\w.-]+)\/[\w.-]+$/, "$1") || null,
    // It becomes a link, so nothing but an ordinary address.
    url: info?.source_url?.startsWith("https://") ? info.source_url : null,
  };
};

const KINDS: Record<string, OtherModel["kind"]> = { TTS: "speech", ASR: "listening", Translation: "translation", Diarisation: "speakers" };

// Everything in VoiceStudio's list that is not on the pages of this app already.
const listOthers = (weights: Weights[], downloads: Download[]): OtherModel[] => {
  const shown = new Set(Object.values(LISTENING_MODELS).map(({ id }) => id));
  const isShown = ({ repo_id, role, engines }: Weights) => shown.has(repo_id) || (role === "TTS" && engines?.some((id) => localModel(id)));
  return weights
    .filter((item) => item.supported !== false && !isShown(item))
    .map((item) => ({
      id: item.repo_id,
      name: item.label || item.repo_id,
      kind: KINDS[item.role] ?? "other",
      sizeGb: item.size_gb ?? null,
      state: stateOfWeights(item, downloads),
      terms: toTerms(item.license_info, item.license_acceptance, true),
    }));
};

const readLists = async (connection: Connection): Promise<Lists> => {
  const [{ backends }, { models }, { jobs }, gguf, audioCpp] = await Promise.all([
    ask<{ backends: Engine[] }>(connection, "/engines/tts"),
    ask<{ models: Weights[] }>(connection, "/models"),
    ask<{ jobs: Download[] }>(connection, "/models/install/status"),
    // Missing on an old Mac.
    ask<GgufSizes>(connection, `/engines/${GGUF}/quants`).catch(() => null),
    // An older VoiceStudio does not have this.
    ask<AudioCppSetup>(connection, `${AUDIO_CPP_SETUP}/status`).catch(() => null),
  ]);
  return { engines: backends, weights: models, downloads: jobs, gguf, audioCpp };
};

export const readStudio = async (user: User): Promise<Studio> => {
  const connection = await connectStudio(user);
  try {
    // Answers at once, so a VoiceStudio that is not running is not waited for. A linked computer
    // has already told whether it runs, and every question to it takes a while.
    if (!connection.relay) await callProvider(connection, "/profiles");
    const lists = await readLists(connection);
    const { weights, downloads } = lists;
    const models = await Promise.all(
      LOCAL_MODELS.map(async (model) => {
        const terms = await readTerms(connection, model, weights);
        return { id: model.id, terms, state: await stateOfModel(connection, model.id, lists, terms !== null) };
      }),
    );
    return {
      isRunning: true,
      models: Object.fromEntries(models.map(({ id, state }) => [id, state])),
      terms: Object.fromEntries(models.flatMap(({ id, terms }) => (terms ? [[id, terms]] : []))),
      listening: Object.fromEntries(
        Object.values(LISTENING_MODELS).map(({ id }) => {
          const own = weights.find(({ repo_id }) => repo_id === id);
          return [id, own ? stateOfWeights(own, downloads) : UNKNOWN_MODEL];
        }),
      ),
      others: listOthers(weights, downloads),
      canListen: findListeningModel({ models: weights }) !== undefined,
      inUse: connection.models,
    };
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    return { isRunning: false, reason: error.text };
  }
};

const sidecarPath = (modelId: string) => `/engines/sidecar/${modelId}/install`;

const installWeights = async (connection: Connection, repoId: string) => {
  await callProvider(connection, "/models/install", { ...jsonBody({ repo_id: repoId }), timeoutMs: LIST_TIMEOUT_MS });
};

// `agreedTo` is the fingerprint of the terms that the user had on the screen. VoiceStudio keeps it.
const agree = async (connection: Connection, termsId: string, agreedTo: string) => {
  try {
    await callProvider(connection, "/models/licenses/accept", { ...jsonBody({ repo_id: termsId, fingerprint: agreedTo, accepted: true }), timeoutMs: LIST_TIMEOUT_MS });
  } catch (error) {
    if (error instanceof ProviderError && error.httpStatus === 409) throw new ProviderError("These terms have changed. Reload the page and read them again.");
    throw error;
  }
};

const findWeights = async (connection: Connection, modelId: string) => weightsOf(modelId, (await ask<{ models: Weights[] }>(connection, "/models")).models);

const agreeForModel = async (connection: Connection, modelId: string, agreedTo: string) => {
  const termsId = localModel(modelId)?.termsId ?? (await findWeights(connection, modelId))?.repo_id;
  if (!termsId) throw new ProviderError("Your VoiceStudio does not know this model. Update it.");
  await agree(connection, termsId, agreedTo);
};

// Starts the download and answers at once. VoiceStudio goes on by itself.
export const downloadModel = async (user: User, modelId: string, agreedTo?: string) => {
  const connection = await connectStudio(user);
  if (agreedTo) await agreeForModel(connection, modelId, agreedTo);
  const { engines, weights, audioCpp } = await readLists(connection);
  const engine = engines.find(({ id }) => id === modelId);
  if (AUDIO_CPP.includes(modelId) && audioCpp?.supported && !audioCpp.installed) {
    await callProvider(connection, AUDIO_CPP_SETUP, { method: "POST", timeoutMs: LIST_TIMEOUT_MS });
  }
  if (engine?.one_click_install && !engine.available) {
    await callProvider(connection, sidecarPath(modelId), { method: "POST", timeoutMs: LIST_TIMEOUT_MS });
  } else if (modelId === GGUF) {
    await callProvider(connection, `/engines/${GGUF}/quants/download`, { ...jsonBody({}), timeoutMs: LIST_TIMEOUT_MS });
  } else {
    const own = weightsOf(modelId, weights);
    if (!own) throw new ProviderError("Your VoiceStudio does not know this model. Update it.");
    if (!own.installed) await installWeights(connection, own.repo_id);
  }
};

// The same for one download from VoiceStudio's own list, by its name on Hugging Face.
export const downloadWeights = async (user: User, repoId: string, agreedTo?: string) => {
  const connection = await connectStudio(user);
  if (agreedTo) await agree(connection, repoId, agreedTo);
  await installWeights(connection, repoId);
};

// VoiceStudio next to this app belongs to the owner, also when others may use it.
const connectForDeleting = async (user: User) => {
  const connection = await connectStudio(user);
  if (!connection.relay && !user.isOwner) throw new ProviderError("Only the owner of this website can delete models here.");
  return connection;
};

// VoiceStudio also takes away what had already arrived.
const cancelInstall = async (connection: Connection, repoId: string) => {
  await callProvider(connection, "/models/install/cancel", { ...jsonBody({ repo_id: repoId }), timeoutMs: LIST_TIMEOUT_MS });
};
const deleteInstalled = async (connection: Connection, repoId: string) => {
  await callProvider(connection, `/models/${repoId}`, { method: "DELETE", timeoutMs: LIST_TIMEOUT_MS });
};

export const cancelWeights = async (user: User, repoId: string) => cancelInstall(await connectStudio(user), repoId);
export const deleteWeights = async (user: User, repoId: string) => {
  await deleteInstalled(await connectForDeleting(user), repoId);
  // It may have been the one that writes down what is said. When this goes wrong, it is still deleted.
  await refreshLists(user).catch(() => undefined);
};

export const cancelModel = async (user: User, modelId: string) => {
  const connection = await connectStudio(user);
  const own = await findWeights(connection, modelId);
  if (own) await cancelInstall(connection, own.repo_id);
};

export const deleteModel = async (user: User, modelId: string) => {
  const connection = await connectForDeleting(user);
  const { engines, weights } = await readLists(connection);
  const own = weightsOf(modelId, weights);
  if (own?.installed) await deleteInstalled(connection, own.repo_id);
  // Its own program goes as well.
  if (engines.some(({ id, available, one_click_install }) => id === modelId && available && one_click_install)) {
    await callProvider(connection, sidecarPath(modelId), { method: "DELETE", timeoutMs: LIST_TIMEOUT_MS });
  }
  // Another model may speak with the same weights.
  const gone = [modelId, ...(own?.engines ?? [])];
  if (connection.relay) return removeModels(user, gone);
  if (!connection.id) return;
  const { isLocalAllowed, ...saved } = connection;
  await saveConnection(user, { ...saved, models: saved.models.filter((id) => !gone.includes(id)) });
};

export const startListeningWith = async (user: User, modelId: string) => {
  const { path, ...request } = chooseListeningRequest(modelId);
  await callProvider(await connectStudio(user), path, { ...request, timeoutMs: LIST_TIMEOUT_MS });
};

// Makes a downloaded model the one VoiceStudio speaks with, and adds it to the app's own lists.
export const startUsingModel = async (user: User, modelId: string, agreedTo?: string) => {
  const studio = await connectStudio(user);
  if (agreedTo) await agreeForModel(studio, modelId, agreedTo);
  await callProvider(studio, "/engines/select", { ...jsonBody({ family: "tts", backend_id: modelId }), timeoutMs: LIST_TIMEOUT_MS });
  if (studio.relay) return putModelFirst(user, modelId);
  const { id, isLocalAllowed, ...connection } = studio;
  await saveConnection(user, { ...connection, id: id || undefined, models: [modelId, ...connection.models.filter((other) => other !== modelId)] });
};

// Remembers what a linked computer can speak with.
export const refreshLists = async (user: User) => {
  const connection = await connectStudio(user);
  if (!connection.relay) return;
  const studio = await readStudio(user);
  if (!studio.isRunning) return;
  const ready = LOCAL_MODELS.filter(({ id }) => studio.models[id]?.step === "ready" && !studio.terms[id]).map(({ id }) => id);
  const voices = await providerMethod(connection, "listVoices")({ ...connection, models: ready });
  await saveLists(user, { ready, voices, canListen: studio.canListen });
};
