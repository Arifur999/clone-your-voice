import type { AppText } from "@/lib/i18n/text";

// Turns any provider's error response into one sentence that says what to do.
// Shapes seen: Fish { status, message } or { code, required_scope, message }, Cartesia { error_code, title, message },
// OpenAI { error: { message, code } }, Google the same but sometimes inside a list,
// fal { detail: "..." } or { detail: [{ msg }] }, VoiceStudio { detail: "..." } or { detail: { code, message } }.

const readString = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined);

const readBody = (body: unknown) => {
  const root = ((Array.isArray(body) ? body[0] : body) ?? {}) as Record<string, unknown>;
  const nested = (typeof root.error === "object" && root.error !== null ? root.error : {}) as Record<string, unknown>;
  const detail = (Array.isArray(root.detail) ? root.detail[0] : root.detail) as { code?: unknown; msg?: unknown; message?: unknown } | null | undefined;
  return {
    missingScope: readString(root.required_scope),
    code: readString(root.error_code) ?? readString(nested.code) ?? readString(detail?.code),
    message: readString(nested.message) ?? readString(root.message) ?? readString(root.error) ?? readString(root.detail) ?? readString(detail?.msg) ?? readString(detail?.message),
  };
};

// Another sentence may follow it.
const endSentence = (message: string) => (/[.!?।]$/.test(message) ? message : `${message}.`);

const NO_CREDIT_CODES = new Set(["quota_exceeded", "insufficient_quota", "insufficient_balance"]);

// `isOnThisComputer` is for a program that runs next to the app. What goes wrong in it, such as too
// little memory, is for the user to solve, so its own words are shown.
export const describeProviderError = (api: string, httpStatus: number, body: unknown, isOnThisComputer = false): AppText => {
  const { missingScope, code, message } = readBody(body);
  if (missingScope) {
    return { key: "{api} did not give this key the permission {scope}. Edit the key on their site, turn on {scope}, save it, and try again in a minute.", values: { api, scope: missingScope } };
  }
  if (httpStatus === 402 || NO_CREDIT_CODES.has(code ?? "")) return { key: "{api} says there is not enough credit for this.", values: { api } };
  // Google answers a wrong key with 400 instead of 401.
  if (httpStatus === 401 || message?.startsWith("API key not valid")) return { key: "{api} rejected the API key. Check it in API settings.", values: { api } };
  if (isOnThisComputer && code === "model_licence_required") {
    return "Nobody has agreed to this model's terms yet. Do that on the page On your computer, or in VoiceStudio under Model Catalogue.";
  }
  if (isOnThisComputer && code === "voice_not_found") return "This voice is no longer in VoiceStudio. Choose another one.";
  if (isOnThisComputer && message) return { key: "{api} refused the request: {reason}", values: { api, reason: endSentence(message) } };
  if (httpStatus === 429) return { key: "{api} is busy, or its request limit is used up. Try again in a minute.", values: { api } };
  if (httpStatus === 503) return { key: "{api} is overloaded right now. It is not about your key or plan. Try again in a minute.", values: { api } };
  if (httpStatus >= 500) return { key: "{api} had a problem on its side. Try again in a minute.", values: { api } };
  return message
    ? { key: "{api} refused the request: {reason}", values: { api, reason: endSentence(message) } }
    : { key: "{api} refused the request (error {status}).", values: { api, status: httpStatus } };
};
