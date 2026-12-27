// Starts the app next to fake voice APIs, so every screen can be tried without an account.
// Speech comes back as a test tone (needs ffmpeg). In API settings, use the key "mock-key" and
// one of these base URLs:
//   Fish Audio  http://localhost:4010/fish
//   Google      http://localhost:4010/google
//   Cartesia    http://localhost:4010/cartesia
//   fal.ai      http://localhost:4010/fal
//   Other       http://localhost:4010/openai   (model "mock-tts", voice "mock-voice")
// For the page "On your computer", open and close a fake VoiceStudio with
// `node scripts/mock-voicestudio.mjs`, as somebody does with the real one.
// Text containing "[fail]" gets a "no credit" error, which also shows what happens halfway
// through a long text. "[busy]" makes the fake Google refuse the first try, which the app
// repeats after 20 seconds, except for the first piece. In a line to translate, "[busy]" is
// refused once and "[fail]" always. A Google translation model called "broken" answers
// nonsense. The fakes refuse requests that the real APIs would refuse.
import { execFile, spawn } from "node:child_process";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { promisify } from "node:util";

const PORT = 4010;
const KEY = "mock-key";
const CHARACTERS_PER_SECOND = 15;
const PREVIEW_URL = `http://localhost:${PORT}/preview.mp3`;

const run = promisify(execFile);

const makeTone = async (text, sampleRate = 44_100, format = ["-b:a", "128k", "-f", "mp3"]) => {
  const seconds = Math.max(1, Math.round(text.length / CHARACTERS_PER_SECOND));
  const args = ["-v", "error", "-f", "lavfi", "-i", `sine=frequency=220:duration=${seconds}`, "-ar", String(sampleRate), ...format, "-"];
  const { stdout } = await run("ffmpeg", args, { encoding: "buffer", maxBuffer: 64 * 1024 * 1024 });
  return new Response(stdout, { headers: { "Content-Type": "audio/mpeg" } });
};

class Refusal extends Error {
  constructor(status, body) {
    super("refused");
    this.response = Response.json(body, { status });
  }
}

const describeFile = async (file) => {
  const head = Buffer.from(await file.slice(0, 12).arrayBuffer()).toString("latin1");
  console.log(`[mock] got ${file.name}, ${file.size} bytes, ${head.startsWith("RIFF") ? "WAV" : file.type}`);
};

const TRANSCRIPT = "এটা একটা পরীক্ষার লেখা। Real API দিলে এখানে আসল কথা আসবে।";

// Two people talking. Word times come without punctuation, as Fish Audio sends them.
const TURNS = [
  { speaker: 0, words: ["Good", "morning.", "How", "are", "you?"], start: 0.5 },
  { speaker: 1, words: ["I", "am", "fine,", "thank", "you."], start: 4 },
  { speaker: 0, words: ["See", "you", "tomorrow."], start: 7.5 },
];
const WORD_SECONDS = 0.4;
const timedWords = ({ words, start }) => words.map((text, i) => ({ text, start: start + i * WORD_SECONDS, end: start + (i + 1) * WORD_SECONDS }));
const withoutMarks = (word) => ({ ...word, text: word.text.replace(/[.,?]/g, "") });

// ---- Fish Audio

const fishVoices = [{ _id: "fish-mine-1", title: "আমার ভয়েস (mock)", state: "trained", tags: ["male", "calm"], samples: [{ audio: PREVIEW_URL }] }];
const fishLibrary = [
  { _id: "fish-library-1", title: "Library voice with a much longer name than usual", state: "trained", tags: ["Female", "young"], samples: [] },
  { _id: "fish-library-2", title: "Library man", state: "trained", tags: ["male"], samples: [] },
];
const fishRefuse = (status, message) => {
  throw new Refusal(status, { status, message });
};

const fish = async (request, path, url) => {
  if (request.headers.get("authorization") !== `Bearer ${KEY}`) fishRefuse(401, "Invalid Token");
  if (path === "/model" && request.method === "GET") {
    return Response.json({ items: url.searchParams.get("self") === "true" ? fishVoices : fishLibrary, has_more: false });
  }
  if (path === "/model" && request.method === "POST") {
    const form = await request.formData();
    for (const field of ["type", "title", "train_mode", "voices"]) if (!form.get(field)) fishRefuse(422, `Missing ${field}`);
    if (form.get("visibility") !== "private") fishRefuse(422, "The clone must be private");
    await describeFile(form.get("voices"));
    const voice = { _id: `fish-mine-${Date.now()}`, title: form.get("title"), state: "trained", samples: [] };
    fishVoices.unshift(voice);
    return Response.json(voice, { status: 201 });
  }
  if (path.startsWith("/model/") && request.method === "DELETE") {
    const index = fishVoices.findIndex((voice) => voice._id === path.slice("/model/".length));
    if (index === -1) fishRefuse(404, "Model not found");
    fishVoices.splice(index, 1);
    return new Response(null, { status: 204 });
  }
  if (path === "/v1/tts") {
    const { text, reference_id, prosody, format } = await request.json();
    const model = request.headers.get("model");
    if (!model) fishRefuse(400, "Missing model header");
    if (model.endsWith("-free") && prosody) fishRefuse(400, "Free models do not support speed");
    if (![...fishVoices, ...fishLibrary].some((voice) => voice._id === reference_id)) fishRefuse(400, "Reference not found");
    if (format !== "mp3") fishRefuse(400, "Expected mp3");
    if (text.includes("[fail]")) fishRefuse(402, "Insufficient balance");
    return makeTone(text);
  }
  if (path === "/v1/asr") {
    const form = await request.formData();
    if (!form.get("audio")) fishRefuse(422, "Missing audio");
    await describeFile(form.get("audio"));
    if (form.get("ignore_timestamps") !== "false") {
      return Response.json({ text: form.get("diarize") === "false" ? TRANSCRIPT : `<|speaker:0|>${TRANSCRIPT}`, duration: 3, segments: [] });
    }
    const speaker_turns = TURNS.map((turn) => {
      const words = timedWords(turn);
      return { speaker: `speaker:${turn.speaker}`, text: turn.words.join(" "), start: words[0].start, end: words.at(-1).end };
    });
    return Response.json({ text: "", duration: 9, segments: TURNS.flatMap(timedWords).map(withoutMarks), speaker_turns });
  }
  return fishRefuse(404, `No mock for ${path}`);
};

// ---- Cartesia

const cartesiaVoices = [
  { id: "cartesia-bn-1", name: "Bangla library voice", is_owner: false, gender: "feminine" },
  { id: "cartesia-bn-2", name: "Another Bangla voice", is_owner: false, gender: "masculine" },
];
const cartesiaRefuse = (status, error_code, message) => {
  throw new Refusal(status, { error_code, title: "Error", message, request_id: "mock" });
};

const cartesia = async (request, path, url) => {
  if (request.headers.get("cartesia-version") !== "2026-08-14") cartesiaRefuse(400, "bad_request", "Missing Cartesia-Version");
  if (request.headers.get("authorization") !== `Bearer ${KEY}`) cartesiaRefuse(401, null, "Invalid API key");
  if (path === "/voices") {
    const owner = url.searchParams.get("is_owner");
    return Response.json({ data: cartesiaVoices.filter((voice) => owner === null || String(voice.is_owner) === owner), has_more: false });
  }
  if (path === "/voices/clone") {
    const form = await request.formData();
    for (const field of ["clip", "name", "language"]) if (!form.get(field)) cartesiaRefuse(400, "bad_request", `Missing ${field}`);
    if (form.get("clip").size > 16 * 1024 * 1024) cartesiaRefuse(413, "file_too_large", "Clip is over 16 MB");
    await describeFile(form.get("clip"));
    return cartesiaRefuse(403, "plan_upgrade_required", "Voice cloning needs a Pro plan.");
  }
  if (path === "/tts/bytes") {
    const { transcript, voice, model_id, output_format } = await request.json();
    if (!transcript || !voice?.id || !model_id || output_format?.container !== "mp3") cartesiaRefuse(400, "bad_request", "Incomplete request");
    return makeTone(transcript);
  }
  if (path === "/stt") {
    const form = await request.formData();
    if (!form.get("timestamp_granularities[]")) return Response.json({ type: "transcript", text: TRANSCRIPT });
    const words = TURNS.flatMap(timedWords);
    return Response.json({ type: "transcript", text: words.map((word) => word.text).join(" "), words: words.map(({ text, ...times }) => ({ word: text, ...times })) });
  }
  return cartesiaRefuse(404, null, `No mock for ${path}`);
};

// ---- OpenAI format. No model list, like many small servers, and 24 kHz audio.

const openai = async (request, path) => {
  if (path === "/audio/speech") {
    const { model, input, voice } = await request.json();
    if (model !== "mock-tts" || voice !== "mock-voice") throw new Refusal(400, { error: { message: `Unknown model or voice: ${model}, ${voice}` } });
    return makeTone(input, 24_000);
  }
  if (path === "/audio/transcriptions") {
    const form = await request.formData();
    if (!form.get("model")) throw new Refusal(400, { error: { message: "Missing model" } });
    return Response.json({ text: TRANSCRIPT, segments: [{ text: "Hello there.", start: 0.5, end: 2 }, { text: "Good bye.", start: 3, end: 4 }] });
  }
  if (path === "/chat/completions") {
    const { messages } = await request.json();
    const lines = JSON.parse(messages[0].content.slice(messages[0].content.lastIndexOf("\n\n")));
    const content = `Here you go:\n\`\`\`json\n${JSON.stringify({ translations: lines.map((line) => `Chat: ${line}`) })}\n\`\`\``;
    return Response.json({ choices: [{ message: { content } }] });
  }
  throw new Refusal(404, { detail: "Not Found" });
};

// ---- Google Gemini. Speech comes back as WAV, and errors inside a list.

const googleVoices = [{ id: "voice_mine1", display_name: "Amar Google voice (mock)", type: "replicated" }];
const googleLibrary = [{ id: "bn-IN-Mock", display_name: "Bangla extra voice", type: "prebuilt", gender: "male" }];
const googleRefuse = (code, status, message) => {
  throw new Refusal(code, [{ error: { code, message, status } }]);
};
const googleWav = async (text) => Buffer.from(await (await makeTone(text, 24_000, ["-c:a", "pcm_s16le", "-f", "wav"])).arrayBuffer()).toString("base64");
const isWav = (audio) => audio?.mime_type === "audio/wav" && Buffer.from(audio.data, "base64").toString("latin1", 0, 4) === "RIFF";
const answer = (content) => Response.json({ id: "interactions/mock", status: "completed", steps: [{ type: "model_output", content: [content] }] });

const busyTexts = new Set();
const interact = async ({ model, input, response_format, generation_config, store }) => {
  if (store !== false) googleRefuse(400, "INVALID_ARGUMENT", "The app must not let Google store requests");
  if (response_format?.type === "audio") {
    const { text } = input[0].content[0];
    const voice = generation_config?.speech_config?.[0]?.voice;
    if (!model.endsWith("-tts") || !voice) googleRefuse(400, "INVALID_ARGUMENT", "Missing speech model or voice");
    if (text.includes("[fail]")) googleRefuse(403, "PERMISSION_DENIED", "Billing is not set up");
    // Too fast once, then fine.
    if (text.includes("[busy]") && !busyTexts.delete(text)) {
      busyTexts.add(text);
      googleRefuse(429, "RESOURCE_EXHAUSTED", "Quota exceeded");
    }
    return answer({ type: "audio", mime_type: "audio/wav", data: await googleWav(text) });
  }
  if (response_format?.mime_type === "application/json") {
    if (model === "broken") return answer({ type: "text", text: "Sorry, no." });
    const lines = JSON.parse(input.slice(input.lastIndexOf("\n\n")));
    if (input.includes("[busy]") && !busyTexts.delete(input)) {
      busyTexts.add(input);
      googleRefuse(503, "UNAVAILABLE", "The model is overloaded.");
    }
    if (input.includes("[fail]")) googleRefuse(503, "UNAVAILABLE", "The model is overloaded.");
    return answer({ type: "text", text: JSON.stringify({ translations: lines.map((line) => `অনুবাদ: ${line}`) }) });
  }
  const { language_codes, mode } = generation_config?.transcription_config ?? {};
  if (input[0].type !== "audio" || !input[0].data || !language_codes) googleRefuse(400, "INVALID_ARGUMENT", "Missing audio or language");
  console.log(`[mock] Google heard ${input[0].mime_type}, ${Math.round(input[0].data.length * 0.75)} bytes`);
  if (!mode) return answer({ type: "text", text: TRANSCRIPT });
  const annotations = TURNS.flatMap((turn) =>
    timedWords(turn).map(({ text, start, end }) => ({
      type: "word_info",
      text,
      speaker: `spk:${turn.speaker}`,
      start_offset: `${start.toFixed(3)}s`,
      end_offset: `${end.toFixed(3)}s`,
    })),
  );
  return answer({ type: "text", text: "", annotations });
};

const google = async (request, path, url) => {
  if (request.headers.get("x-goog-api-key") !== KEY) googleRefuse(400, "INVALID_ARGUMENT", "API key not valid. Please pass a valid API key.");
  if (path === "/interactions") return interact(await request.json());
  if (path === "/voices" && request.method === "GET") {
    const types = url.searchParams.getAll("type");
    return Response.json({ voices: [...googleVoices, ...googleLibrary].filter((voice) => types.includes(voice.type)) });
  }
  if (path === "/voices") {
    const { store, voice } = await request.json();
    if (!store || voice.type !== "replicated" || !voice.display_name) googleRefuse(400, "INVALID_ARGUMENT", "Incomplete voice");
    if (!isWav(voice.replicated.source_audio) || !isWav(voice.replicated.consent_audio)) googleRefuse(400, "INVALID_ARGUMENT", "Two WAV recordings are needed");
    const seconds = (Buffer.from(voice.replicated.source_audio.data, "base64").length - 44) / 48_000;
    if (seconds < 9.5 || seconds > 30.5) googleRefuse(400, "INVALID_ARGUMENT", `The voice clip must be 10 to 30 seconds, got ${seconds.toFixed(1)}`);
    if (voice.display_name === "free") googleRefuse(403, "PERMISSION_DENIED", "Voice replication needs a paid tier.");
    googleVoices.unshift({ id: `voice_${Date.now()}`, display_name: voice.display_name, type: "replicated" });
    return Response.json(googleVoices[0]);
  }
  const index = googleVoices.findIndex((voice) => `/voices/${voice.id}` === path);
  if (request.method === "DELETE" && index !== -1) {
    googleVoices.splice(index, 1);
    return Response.json({});
  }
  return googleRefuse(404, "NOT_FOUND", `No mock for ${path}`);
};

// ---- fal.ai. Files are uploaded first, then a model runs in a queue.

const FAL = `http://localhost:${PORT}/fal`;
const falFiles = new Map();
const falJobs = new Map();
const falRefuse = (status, detail) => {
  throw new Refusal(status, { detail });
};

const startFalJob = (path, input) => {
  if (path.includes("speech-to-speech")) {
    for (const field of ["source_audio_url", "target_voice_audio_url"]) if (!falFiles.get(input[field])) falRefuse(422, [{ loc: ["body", field], msg: "Could not download the file" }]);
  } else if (!input.prompt || !(input.duration >= 1)) falRefuse(422, [{ loc: ["body", "prompt"], msg: "Prompt and duration are needed" }]);
  const id = `job${falJobs.size}`;
  falJobs.set(id, { polls: 0, failed: input.prompt?.includes("[late fail]"), file: path.includes("cassetteai") ? "audio_file" : "audio" });
  const url = `${FAL}${path}/requests/${id}`;
  return Response.json({ request_id: id, status_url: `${url}/status`, response_url: url });
};

const fal = async (request, path) => {
  if (path.startsWith("/files/")) {
    const url = `${FAL}${path}`;
    if (request.method === "PUT") falFiles.set(url, (await request.arrayBuffer()).byteLength);
    return request.method === "PUT" ? new Response(null, { status: 200 }) : makeTone("x".repeat(60), 24_000, ["-c:a", "pcm_s16le", "-f", "wav"]);
  }
  if (request.headers.get("authorization") !== `Key ${KEY}`) falRefuse(401, "Cannot access application, invalid key");
  if (path === "/storage/upload/initiate") {
    const url = `${FAL}/files/${falFiles.size}-${Date.now()}${Math.random()}`;
    return Response.json({ upload_url: url, file_url: url });
  }
  const [, id, isStatus] = path.match(/\/requests\/(job\d+)(\/status)?$/) ?? [];
  if (!id) {
    const input = await request.json();
    if (input.prompt?.includes("[fail]")) falRefuse(403, "User is locked. Reason: Exhausted balance.");
    return startFalJob(path, input);
  }
  const job = falJobs.get(id);
  if (!isStatus) return Response.json({ [job.file]: { url: `${FAL}/files/result` } });
  job.polls += 1;
  if (job.polls < 2) return Response.json({ status: "IN_PROGRESS" });
  return Response.json({ status: "COMPLETED", ...(job.failed && { error: "Runner disconnected" }) });
};

const APIS = { fish, google, cartesia, fal, openai };

const server = createServer(async (incoming, outgoing) => {
  const url = new URL(incoming.url, `http://localhost:${PORT}`);
  const hasBody = incoming.method !== "GET" && incoming.method !== "DELETE";
  const request = new Request(url, {
    method: incoming.method,
    headers: incoming.headers,
    ...(hasBody && { body: Readable.toWeb(incoming), duplex: "half" }),
  });

  let response;
  try {
    const [, name, path = ""] = url.pathname.match(/^\/([^/]+)(\/.*)?$/) ?? [];
    if (url.pathname === "/preview.mp3") response = await makeTone("x".repeat(30));
    else response = APIS[name] ? await APIS[name](request, path, url) : new Response(null, { status: 404 });
  } catch (error) {
    if (!(error instanceof Refusal)) console.error("[mock]", error);
    response = error instanceof Refusal ? error.response : new Response(null, { status: 500 });
  }
  outgoing.writeHead(response.status, Object.fromEntries(response.headers));
  outgoing.end(Buffer.from(await response.arrayBuffer()));
});

server.listen(PORT, "127.0.0.1", () => {
  const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev"], { stdio: "inherit" });
  next.on("exit", (code) => process.exit(code ?? 0));
});
