// Turns any provider's error response into one sentence that says what to do.
// Shapes seen: Fish { status, message }, Cartesia { error_code, title, message },
// OpenAI { error: { message, code } }, Google the same but sometimes inside a list,
// fal { detail: "..." } or { detail: [{ msg }] }.

const readString = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined);

const readBody = (body: unknown) => {
  const root = ((Array.isArray(body) ? body[0] : body) ?? {}) as Record<string, unknown>;
  const nested = (typeof root.error === "object" && root.error !== null ? root.error : {}) as Record<string, unknown>;
  return {
    code: readString(root.error_code) ?? readString(nested.code),
    message: readString(nested.message) ?? readString(root.message) ?? readString(root.error) ?? readString(root.detail) ?? readString((root.detail as { msg?: unknown }[] | undefined)?.[0]?.msg),
  };
};

const NO_CREDIT_CODES = new Set(["quota_exceeded", "insufficient_quota", "insufficient_balance"]);

export const describeProviderError = (api: string, httpStatus: number, body: unknown): string => {
  const { code, message } = readBody(body);
  if (httpStatus === 402 || NO_CREDIT_CODES.has(code ?? "")) return `${api} says there is not enough credit for this.`;
  // Google answers a wrong key with 400 instead of 401.
  if (httpStatus === 401 || message?.startsWith("API key not valid")) return `${api} rejected the API key. Check it in API settings.`;
  if (httpStatus === 429) return `${api} is busy, or its request limit is used up. Try again in a minute.`;
  if (httpStatus >= 500) return `${api} had a problem on its side. Try again in a minute.`;
  return message ? `${api} refused the request: ${message}` : `${api} refused the request (error ${httpStatus}).`;
};
