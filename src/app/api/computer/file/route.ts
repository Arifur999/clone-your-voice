import { getUser } from "@/lib/auth";
import { z } from "@/lib/zod";
import { ProviderError } from "@/services/providers";
import { readSharedPart, sharedPathSchema } from "@/services/sharedFiles.services";

const schema = sharedPathSchema.extend({ from: z.number().int().min(0) });

// One part of a file on the linked computer. The browser asks for the next one until it has all
// of it, because Vercel answers with no more than 4.5 MB at once.
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ message: "Sign in first" }, { status: 401 });
  const wanted = schema.safeParse(await request.json().catch(() => null)).data;
  if (!wanted) return Response.json({ message: "Not understood" }, { status: 400 });

  try {
    // Never opened by the browser as a page of this site.
    const headers = { "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
    return new Response(await readSharedPart(user, wanted), { headers });
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    return Response.json({ message: error.text }, { status: 503 });
  }
}
