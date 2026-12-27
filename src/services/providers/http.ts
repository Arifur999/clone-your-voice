import "server-only";
import { TRANSLATORS, type AppText } from "@/lib/i18n/text";
import { IS_CLOUD } from "@/lib/limits";
import { logger } from "@/lib/logger";
import { PROVIDERS } from "@/lib/providers/catalog";
import { describeProviderError } from "@/lib/providers/providerError";
import type { Connection } from "@/types/tts.types";
import { anyNetwork, PRIVATE_ADDRESS, publicNetwork } from "./publicNetwork";

// `text` is always safe to show to the user, and `message` is the same in English for the log.
export class ProviderError extends Error {
  constructor(
    readonly text: AppText,
    readonly httpStatus?: number,
  ) {
    super(TRANSLATORS.en(text));
  }
}

// Shorter on Vercel, which ends every request after 5 minutes without saying why.
export const TIMEOUT_MS = {
  read: 15_000,
  translate: IS_CLOUD ? 60_000 : 120_000,
  clone: 120_000,
  speech: IS_CLOUD ? 90_000 : 180_000,
  transcribe: IS_CLOUD ? 200_000 : 900_000,
  // A model on the user's own computer costs nothing, but may be slow.
  local: 1_800_000,
};

const LOOPBACK = /^https?:\/\/(localhost|127\.|\[::1\])/;

interface RequestOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>;
  timeoutMs?: number;
  isOnThisComputer?: boolean;
}

const refuseErrors = async (response: Response, apiName: string, path: string | undefined, isOnThisComputer?: boolean) => {
  if (response.ok) return response;
  const body: unknown = await response.json().catch(() => null);
  const error = new ProviderError(describeProviderError(apiName, response.status, body, isOnThisComputer), response.status);
  logger.warn("Provider returned an error", { api: apiName, path, status: response.status, message: error.message });
  throw error;
};

export const callUrl = async (
  { name: apiName, isLocalAllowed }: Pick<Connection, "name" | "isLocalAllowed">,
  url: string,
  { timeoutMs = TIMEOUT_MS.read, isOnThisComputer, ...init }: RequestOptions = {},
): Promise<Response> => {
  // Upload links carry a signature after the "?", so only the part before it is logged.
  const path = url.split("?")[0];
  let response: Response;
  try {
    // TypeScript's fetch types leave out Node's `dispatcher`, which decides where a request may go.
    const network = { dispatcher: isLocalAllowed ? anyNetwork : publicNetwork } as RequestInit;
    response = await fetch(url, { ...init, ...network, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  } catch (error) {
    const reason = error instanceof Error ? error.name : "unknown";
    if ((error as { cause?: { code?: string } }).cause?.code === PRIVATE_ADDRESS) {
      logger.warn("Kept a user off the private network", { api: apiName });
      throw new ProviderError({ key: "{api} is on a private network, which only the owner of this app can use.", values: { api: apiName } });
    }
    logger.warn("Provider request failed", { api: apiName, path, reason });
    const values = { api: apiName };
    if (reason === "TimeoutError") throw new ProviderError({ key: "{api} took too long to answer.", values });
    if (LOOPBACK.test(url)) throw new ProviderError({ key: "{api} is not running on the computer that runs this app. Open it there and try again.", values });
    throw new ProviderError({ key: "Could not reach {api}. Check the internet connection and the base URL.", values });
  }

  return refuseErrors(response, apiName, path, isOnThisComputer);
};

interface ProviderRequestOptions extends RequestOptions {
  // For providers that do not use "Authorization: Bearer <key>".
  auth?: Record<string, string>;
}

export const callProvider = async (connection: Connection, path: string, { auth, headers, ...options }: ProviderRequestOptions = {}) => {
  const { name, baseUrl, apiKey, provider, relay } = connection;
  const { isOnThisComputer } = PROVIDERS[provider];
  if (relay) {
    const { method, body, timeoutMs = TIMEOUT_MS.read } = options;
    // The type belongs to the body, so a JSON text needs its own.
    const typed = typeof body === "string" ? new Blob([body], { type: headers?.["Content-Type"] }) : body;
    return refuseErrors(await relay(path, { method, body: typed, timeoutMs }), name, path.split("?")[0], isOnThisComputer);
  }
  return callUrl(connection, `${baseUrl.replace(/\/+$/, "")}${path}`, {
    ...options,
    isOnThisComputer,
    headers: { ...headers, ...(auth ?? (apiKey ? { Authorization: `Bearer ${apiKey}` } : {})) },
  });
};

export const readAudio = async (response: Response) => Buffer.from(await response.arrayBuffer());

export const jsonBody = (body: unknown) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
