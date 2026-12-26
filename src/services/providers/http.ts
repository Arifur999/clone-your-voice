import "server-only";
import { IS_CLOUD } from "@/lib/limits";
import { logger } from "@/lib/logger";
import { describeProviderError } from "@/lib/providers/providerError";
import type { Connection } from "@/types/tts.types";
import { PRIVATE_ADDRESS, publicNetwork } from "./publicNetwork";

// `message` is always safe to show to the user.
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly httpStatus?: number,
  ) {
    super(message);
  }
}

// Shorter on Vercel, which ends every request after 5 minutes without saying why.
export const TIMEOUT_MS = {
  read: 15_000,
  translate: IS_CLOUD ? 60_000 : 120_000,
  clone: 120_000,
  speech: IS_CLOUD ? 90_000 : 180_000,
  transcribe: IS_CLOUD ? 200_000 : 900_000,
};

interface RequestOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export const callUrl = async (
  { name: apiName, isLocalAllowed }: Pick<Connection, "name" | "isLocalAllowed">,
  url: string,
  { timeoutMs = TIMEOUT_MS.read, ...init }: RequestOptions = {},
): Promise<Response> => {
  // Upload links carry a signature after the "?", so only the part before it is logged.
  const path = url.split("?")[0];
  let response: Response;
  try {
    // TypeScript's fetch types leave out Node's `dispatcher`, which decides where a request may go.
    const network = (isLocalAllowed ? {} : { dispatcher: publicNetwork }) as RequestInit;
    response = await fetch(url, { ...init, ...network, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  } catch (error) {
    const reason = error instanceof Error ? error.name : "unknown";
    if ((error as { cause?: { code?: string } }).cause?.code === PRIVATE_ADDRESS) {
      logger.warn("Kept a user off the private network", { api: apiName });
      throw new ProviderError(`${apiName} is on a private network, which only the owner of this app can use.`);
    }
    logger.warn("Provider request failed", { api: apiName, path, reason });
    throw new ProviderError(
      reason === "TimeoutError" ? `${apiName} took too long to answer.` : `Could not reach ${apiName}. Check the internet connection and the base URL.`,
    );
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message = describeProviderError(apiName, response.status, body);
    logger.warn("Provider returned an error", { api: apiName, path, status: response.status, message });
    throw new ProviderError(message, response.status);
  }
  return response;
};

interface ProviderRequestOptions extends RequestOptions {
  // For providers that do not use "Authorization: Bearer <key>".
  auth?: Record<string, string>;
}

export const callProvider = async (connection: Connection, path: string, { auth, headers, ...options }: ProviderRequestOptions = {}) => {
  const { baseUrl, apiKey } = connection;
  return callUrl(connection, `${baseUrl.replace(/\/+$/, "")}${path}`, {
    ...options,
    headers: { ...headers, ...(auth ?? (apiKey ? { Authorization: `Bearer ${apiKey}` } : {})) },
  });
};

export const readAudio = async (response: Response) => Buffer.from(await response.arrayBuffer());

export const jsonBody = (body: unknown) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
