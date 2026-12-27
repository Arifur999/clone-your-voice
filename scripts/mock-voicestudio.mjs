// A fake VoiceStudio, at the address of the real one, to try the page "On your computer" without
// downloading anything. A "download" takes 10 seconds, and starts from nothing each time this runs.
// Speech is a test tone (needs ffmpeg), and text containing "[fail]" gets an error.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { promisify } from "node:util";

// Another port is for when the real one is open. The helper finds it with "studioPort" in the
// settings.json of its --portable folder.
const PORT = Number(process.env.STUDIO_PORT ?? 3900);
const DOWNLOAD_MS = 10_000;
const run = promisify(execFile);

const FORMATS = {
  wav: { type: "audio/wav", args: ["-c:a", "pcm_s16le", "-f", "wav"] },
  flac: { type: "audio/flac", args: ["-f", "flac"] },
};
const makeTone = async (seconds, format = "wav") => {
  const { type, args } = FORMATS[format];
  const { stdout } = await run(
    "ffmpeg",
    ["-v", "error", "-f", "lavfi", "-i", `sine=frequency=180:duration=${seconds}`, "-ar", "24000", ...args, "-"],
    { encoding: "buffer", maxBuffer: 64 * 1024 * 1024 },
  );
  return new Response(stdout, { headers: { "Content-Type": type } });
};

class Refusal extends Error {
  constructor(status, detail) {
    super("refused");
    this.response = Response.json({ detail }, { status });
  }
}
const refuse = (status, detail) => {
  throw new Refusal(status, detail);
};

// ---- Downloads: the time each one started

const started = new Map();
const progress = (id) => (started.has(id) ? Math.min(1, (Date.now() - started.get(id)) / DOWNLOAD_MS) : 0);
const isThere = (id) => progress(id) === 1;
const start = (id) => {
  if (!started.has(id)) started.set(id, Date.now());
  return Response.json({ status: "started" });
};

// ---- Models

const GGUF = "omnivoice-gguf";
const REPOS = [
  { repo_id: "k2-fsa/OmniVoice", role: "TTS", engines: ["omnivoice"] },
  { repo_id: "Systran/faster-whisper-small", role: "ASR", engines: ["faster-whisper"] },
  { repo_id: "deepdml/faster-whisper-large-v3-turbo-ct2", role: "ASR", engines: ["faster-whisper"] },
];
// Like the real one, it lets nobody speak with these before they agree to the terms.
const TERMS = {
  "k2-fsa/OmniVoice": { engine: "omnivoice", category: "noncommercial", license: "CC-BY-NC; Higgs Audio 2; Meta Llama 3", credit: "OmniVoice — Han Zhu and coauthors" },
  "Serveurperso/OmniVoice-GGUF": { engine: GGUF, category: "noncommercial", license: "CC-BY-NC-4.0; Higgs Audio 2; Meta Llama 3", credit: "OmniVoice — Han Zhu and coauthors; GGUF conversion by Serveurperso" },
  "IndexTeam/IndexTTS-2.5": { engine: "indextts2", category: "unknown", license: "other", credit: "IndexTeam/IndexTTS-2.5" },
  "Supertone/supertonic-3": { engine: "supertonic3", category: "conditions", license: "openrail", credit: "Supertone/supertonic-3" },
};
const agreed = new Set();
const termsOf = (repo) => {
  const terms = TERMS[repo];
  if (!terms) return {};
  const { category, license, credit } = terms;
  const fingerprint = `v2:${createHash("sha256").update(repo + license).digest("hex")}`;
  return { info: { credit, source_url: `https://huggingface.co/${repo}` }, acceptance: { repo_id: repo, license, category, required: true, accepted: agreed.has(repo), fingerprint } };
};
const waitsForTerms = (engine) => Object.entries(TERMS).find(([repo, terms]) => terms.engine === engine && !agreed.has(repo))?.[0];

// Each needs a setup of its own first.
const SEPARATE = ["voxcpm2", "cosyvoice", "moss-tts-nano", "supertonic3", "indextts2", "confucius4-tts", "pockettts", "moss-tts-v15"];

const engines = () => [
  { id: "omnivoice", available: true, routing_status: "accelerated" },
  { id: GGUF, available: true, routing_status: "accelerated" },
  { id: "qwen3-tts", available: false, one_click_install: true, routing_status: "unavailable", routing_reason: "Needs an NVIDIA card with 6 GB" },
  { id: "kittentts", available: false, one_click_install: false, reason: "kittentts is not installed", routing_status: "cpu_only" },
  ...SEPARATE.map((id) => ({
    id,
    // The real one hides this model until its terms are agreed to.
    available: isThere(id) && !(id === "supertonic3" && waitsForTerms(id)),
    one_click_install: true,
    routing_status: "cpu_only",
    preset_voices: id === "supertonic3" ? ["F1", "M1"] : [],
  })),
];

const selected = { tts: "omnivoice", asr: "Systran/faster-whisper-large-v3" };
const profiles = [];

const readSeconds = async (file) => {
  const wav = Buffer.from(await file.arrayBuffer());
  if (wav.toString("latin1", 0, 4) !== "RIFF") refuse(400, "The mock only takes WAV");
  return (wav.length - 44) / wav.readUInt32LE(28);
};

const speak = async ({ model, input, voice, instruct, response_format }) => {
  const engine = model === "tts-1" ? selected.tts : model;
  if (!engines().some(({ id, available }) => id === engine && available)) refuse(400, `Unknown engine ${engine}`);
  const repo = waitsForTerms(engine);
  if (repo) refuse(403, { code: "model_licence_required", message: `Licence not accepted for ${repo}. Review and accept it in Model Catalogue.`, models: [{ repo_id: repo }] });
  if (engine === GGUF && !isThere(GGUF)) refuse(503, "The GGUF weights are not downloaded");
  const isPreset = engine === "supertonic3" && ["F1", "M1"].includes(voice);
  if (!isPreset && voice !== "default" && !profiles.some(({ id }) => id === voice)) refuse(404, `Voice ${voice} not found`);
  if (input.includes("[fail]")) refuse(500, "CUDA out of memory");
  console.log(`[mock] ${engine} speaks ${input.length} characters as ${voice}${instruct ? `, ${instruct}` : ""}`);
  // The real one needs a moment too.
  await new Promise((resolve) => setTimeout(resolve, 2_000));
  return makeTone(Math.max(1, Math.round(input.length / 15)), response_format);
};

const routes = {
  "GET /health": () => Response.json({ status: "ok" }),
  "GET /profiles": () => Response.json(profiles),
  "POST /profiles": async (request) => {
    const form = await request.formData();
    const seconds = await readSeconds(form.get("ref_audio"));
    if (!form.get("ref_text")) refuse(422, "The sample's text is missing, and the GGUF model cannot clone without it");
    if (seconds > 20) refuse(422, `The sample is ${seconds.toFixed(1)} seconds, more than 20`);
    console.log(`[mock] cloned "${form.get("name")}" from ${seconds.toFixed(1)} seconds`);
    const profile = { id: `p${Date.now()}`, name: form.get("name"), kind: "clone", audio_url: "/profiles/audio" };
    profiles.unshift(profile);
    return Response.json(profile);
  },
  "GET /engines/tts": () => Response.json({ active: selected.tts, backends: engines() }),
  "POST /engines/select": async (request) => {
    const { family, backend_id, model_id } = await request.json();
    if (family === "asr" && !isThere(model_id)) refuse(400, `${model_id} is not installed`);
    selected[family] = family === "asr" ? model_id : backend_id;
    return Response.json({ status: "ok" });
  },
  [`GET /engines/${GGUF}/quants`]: () => {
    const done = progress(GGUF);
    return Response.json({
      options: [{ quant: "Q8_0", selected: true, installed: done === 1 }],
      download: { state: done > 0 && done < 1 ? "running" : "idle", bytes_done: done * 945e6, bytes_total: 945e6, error: null },
    });
  },
  [`POST /engines/${GGUF}/quants/download`]: () => start(GGUF),
  "GET /models": () =>
    Response.json({
      models: REPOS.map((repo) => {
        const { info, acceptance } = termsOf(repo.repo_id);
        return { ...repo, installed: isThere(repo.repo_id), supported: true, curated: true, license_info: info, license_acceptance: acceptance };
      }),
    }),
  "POST /models/licenses/accept": async (request) => {
    const { repo_id, fingerprint, accepted } = await request.json();
    if (accepted !== true) refuse(400, { code: "acceptance_required" });
    if (termsOf(repo_id).acceptance?.fingerprint !== fingerprint) refuse(409, { code: "terms_changed" });
    agreed.add(repo_id);
    console.log(`[mock] somebody agreed to the terms of ${repo_id}`);
    return Response.json(termsOf(repo_id).acceptance);
  },
  "POST /models/install": async (request) => {
    const { repo_id } = await request.json();
    if (!REPOS.some((repo) => repo.repo_id === repo_id)) refuse(404, `Unknown model ${repo_id}`);
    return start(repo_id);
  },
  "GET /models/install/status": () =>
    Response.json({
      jobs: REPOS.filter(({ repo_id }) => started.has(repo_id) && !isThere(repo_id)).map(({ repo_id }) => ({
        repo_id,
        state: "downloading",
        bytes_done: progress(repo_id) * 1e9,
        total_bytes: 1e9,
      })),
    }),
  "POST /v1/audio/speech": async (request) => speak(await request.json()),
  "POST /v1/audio/transcriptions": async (request) => {
    const form = await request.formData();
    if (!isThere(selected.asr)) refuse(409, { error: "asr_model_missing", message: "No speech recognition model is installed" });
    const words = ["Good", "morning.", "How", "are", "you?"].map((word, i) => ({ word, start: i * 0.4, end: (i + 1) * 0.4 }));
    return Response.json({ text: "এটা একটা পরীক্ষার লেখা।", ...(form.get("response_format") === "verbose_json" && { text: "Good morning. How are you?", words }) });
  },
};

const answer = async (request, path) => {
  const route = routes[`${request.method} ${path}`];
  if (route) return route(request);

  const [, engine, action] = path.match(/^\/engines\/sidecar\/([^/]+)\/install(\/status)?$/) ?? [];
  if (engine && !SEPARATE.includes(engine)) refuse(404, `Unknown engine ${engine}`);
  if (engine && !action) return start(engine);
  if (engine) {
    const done = progress(engine);
    return Response.json({ installed: done === 1, job: done > 0 && done < 1 ? { state: "running", weights_progress: { pct: done } } : null });
  }

  const [, repo] = path.match(/^\/models\/licenses\/details\/(.+)$/) ?? [];
  if (repo) return Response.json(termsOf(repo));

  const [, id, isAudio] = path.match(/^\/profiles\/([^/]+)(\/audio)?$/) ?? [];
  const index = profiles.findIndex((profile) => profile.id === id);
  if (index === -1) refuse(404, "Not Found");
  if (isAudio) return makeTone(3);
  profiles.splice(index, 1);
  return Response.json({ status: "deleted" });
};

const server = createServer(async (incoming, outgoing) => {
  const url = new URL(incoming.url, `http://127.0.0.1:${PORT}`);
  const hasBody = incoming.method === "POST";
  const request = new Request(url, { method: incoming.method, headers: incoming.headers, ...(hasBody && { body: Readable.toWeb(incoming), duplex: "half" }) });
  let response;
  try {
    response = await answer(request, url.pathname);
  } catch (error) {
    if (!(error instanceof Refusal)) console.error("[mock]", error);
    response = error instanceof Refusal ? error.response : new Response(null, { status: 500 });
  }
  outgoing.writeHead(response.status, Object.fromEntries(response.headers));
  outgoing.end(Buffer.from(await response.arrayBuffer()));
});

server.on("error", ({ code }) => {
  console.error(code === "EADDRINUSE" ? `Port ${PORT} is taken. Is the real VoiceStudio open? Close it first.` : code);
  process.exit(1);
});
server.listen(PORT, "127.0.0.1", () => console.log(`Fake VoiceStudio on http://127.0.0.1:${PORT}`));
