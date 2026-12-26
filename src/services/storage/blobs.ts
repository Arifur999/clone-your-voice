import "server-only";
import { del, get, issueSignedToken, list, presignUrl, put, type IssuedSignedToken } from "@vercel/blob";

// Audio and video in a private Vercel Blob store. Browsers get links that work for a short
// time, so big files do not pass through the app, which may only answer with 4.5 MB.

const MINUTE = 60_000;
const LINK_MS = 60 * MINUTE;
const TOKEN_MS = 24 * 60 * MINUTE;

// One token signs every link, which saves a request for each.
let readToken: IssuedSignedToken | null = null;
const getReadToken = async () => {
  if (!readToken || readToken.validUntil < Date.now() + LINK_MS) {
    readToken = await issueSignedToken({ operations: ["get"], validUntil: Date.now() + TOKEN_MS });
  }
  return readToken;
};

export const checkBlobs = async () => {
  await getReadToken();
};

export const saveBlob = async (key: string, data: Buffer) => {
  await put(key, data, { access: "private", addRandomSuffix: false });
};

export const linkToBlob = async (key: string, isDownload: boolean): Promise<Response> => {
  const { presignedUrl } = await presignUrl(await getReadToken(), {
    operation: "get",
    pathname: key,
    access: "private",
    validUntil: Date.now() + LINK_MS,
  });
  const url = new URL(presignedUrl);
  if (isDownload) url.searchParams.set("download", "1");
  // The browser may reuse the link for half of its life, so it never starts with an old one.
  return new Response(null, { status: 302, headers: { Location: url.href, "Cache-Control": `private, max-age=${LINK_MS / 2 / 1000}` } });
};

export const removeBlobs = async (keys: string[]) => {
  if (keys.length > 0) await del(keys);
};

export const removeBlobFolder = async (folder: string) => {
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: `${folder}/`, cursor });
    await removeBlobs(page.blobs.map(({ url }) => url));
    cursor = page.cursor;
  } while (cursor);
};

// A link the browser sends one file to. Blob deletes the file by itself after a day or two.
export const createUploadLink = async (key: string, maximumSizeInBytes: number) => {
  const limits = { pathname: key, maximumSizeInBytes, validUntil: Date.now() + LINK_MS };
  const token = await issueSignedToken({ ...limits, operations: ["put"] });
  const { presignedUrl } = await presignUrl(token, { ...limits, operation: "put", access: "private", addRandomSuffix: false, ttlDays: 1 });
  return presignedUrl;
};

export const readBlob = async (key: string): Promise<ArrayBuffer | null> => {
  const result = await get(key, { access: "private" });
  return result?.statusCode === 200 ? new Response(result.stream).arrayBuffer() : null;
};
