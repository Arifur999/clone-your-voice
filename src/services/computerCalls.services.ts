import "server-only";
import { randomUUID } from "node:crypto";
import { IS_CLOUD } from "@/lib/limits";
import { z } from "@/lib/zod";
import type { HelperAnswer, HelperTask } from "@/types/computer.types";
import type { User } from "@/types/user.types";
import { getComputer, isOnline, wakeComputer } from "./linkedComputer.services";
import { ProviderError } from "./providers/http";
import { storage } from "./storage";
import { userKey } from "./userFolder";

// Asks VoiceStudio on a linked computer something short, and waits for the answer. The question
// waits in the storage until the computer's helper fetches it.

const LOOK_EVERY_MS = 300;
// Vercel ends every request after 5 minutes.
const MAX_WAIT_MS = IS_CLOUD ? 120_000 : 300_000;

const callSchema = z.object({
  id: z.uuid(),
  until: z.number(),
  task: z.object({ method: z.string(), path: z.string(), type: z.string().nullable(), body: z.string().nullable(), timeoutSeconds: z.number() }),
  answer: z.object({ status: z.number(), type: z.string().nullable(), problem: z.string().nullable(), body: z.string() }).nullable(),
});
type Call = z.infer<typeof callSchema>;

const callsFolder = (user: User) => userKey(user, "computer-calls");
const callKey = (user: User, id: string) => `${callsFolder(user)}/${z.uuid().parse(id)}.json`;
const toCall = (saved: unknown) => callSchema.safeParse(saved).data;

const describeSilence = (problem: string | null, name: string) => {
  if (problem === "timeout") return new ProviderError({ key: "{api} took too long to answer.", values: { api: "VoiceStudio" } });
  if (problem === "not-allowed" || problem === "too-large") return new ProviderError({ key: "The helper on {name} cannot do this. Install its newest version.", values: { name } });
  return new ProviderError({ key: "VoiceStudio is not running on {name}. Start it on the page On your computer.", values: { name } });
};

interface Question {
  method?: string;
  headers?: Record<string, string>;
  body?: BodyInit | null;
  timeoutMs: number;
}

// The way the helper gets a question.
export const toTask = async (path: string, { method = "GET", headers, body, timeoutMs }: Question): Promise<Omit<HelperTask, "id">> => {
  // Request turns any kind of body into bytes, with the type that belongs to them.
  const request = new Request("http://computer", { method, headers, body });
  return {
    method,
    path,
    type: body ? request.headers.get("content-type") : null,
    body: body ? Buffer.from(await request.arrayBuffer()).toString("base64") : null,
    timeoutSeconds: Math.ceil(timeoutMs / 1000),
  };
};

const waitForAnswer = async (key: string, until: number) => {
  while (Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, LOOK_EVERY_MS));
    const answer = toCall(await storage.readJson(key))?.answer;
    if (answer) return answer;
  }
  return null;
};

export const askComputer = async (user: User, path: string, question: Question): Promise<Response> => {
  const computer = await getComputer(user);
  if (!isOnline(computer)) {
    await wakeComputer(user);
    throw new ProviderError({ key: "{name} is not connected right now. Is it on, with the helper running?", values: { name: computer.name } });
  }

  const waitMs = Math.min(question.timeoutMs, MAX_WAIT_MS);
  const id = randomUUID();
  const key = callKey(user, id);
  const until = Date.now() + waitMs;
  const call: Call = { id, until, task: await toTask(path, { ...question, timeoutMs: waitMs }), answer: null };

  await storage.changeJson(key, () => call);
  try {
    await wakeComputer(user);
    const answer = await waitForAnswer(key, until);
    if (!answer?.status) throw describeSilence(answer ? answer.problem : "timeout", computer.name);
    // Some statuses, such as 204, may not have a body.
    const content = answer.body ? Buffer.from(answer.body, "base64") : null;
    return new Response(content, { status: answer.status, headers: answer.type ? { "Content-Type": answer.type } : {} });
  } finally {
    await storage.remove(key);
  }
};

// The questions that the helper has not fetched yet. `busy` are the ones it is working on.
export const listCalls = async (user: User, busy: string[]): Promise<HelperTask[]> => {
  const calls = (await storage.listJson(callsFolder(user))).map(toCall).filter((call) => call !== undefined);
  const old = calls.filter(({ until }) => until < Date.now());
  // Left behind by a request that was cut off.
  if (old.length > 0) await storage.remove(...old.map(({ id }) => callKey(user, id)));
  return calls.filter(({ id, until, answer }) => !answer && until >= Date.now() && !busy.includes(id)).map(({ id, task }) => ({ id, ...task }));
};

export const saveCallAnswer = async (user: User, id: string, { body, ...answer }: HelperAnswer) =>
  storage.changeJson(callKey(user, id), (saved) => {
    const call = toCall(saved);
    return call ? { ...call, answer: { ...answer, body: body.toString("base64") } } : null;
  });
