import type { NextConfig } from "next";

const isCloud = process.env.VERCEL === "1";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Read by lib/limits.ts, in the browser too.
  env: { NEXT_PUBLIC_IS_CLOUD: isCloud ? "1" : "" },
  // scripts/prepare-cloud.mjs puts ffmpeg there, and nothing imports it.
  outputFileTracingIncludes: isCloud ? { "/**": ["./ffmpeg/**"] } : {},
  // The name that the Windows app had in the beginning.
  redirects: async () => [{ source: "/Voice-TTS-Helper.exe", destination: "/Voice-TTS.exe", permanent: false }],
  // No "X-Powered-By: Next.js".
  poweredByHeader: false,
  // By default `next dev` prints what every Server Action receives, which includes API keys.
  logging: { serverFunctions: false },
  // Audio and video uploads go through Server Actions, and proxy.ts buffers the same request.
  experimental: {
    serverActions: { bodySizeLimit: "201mb" },
    proxyClientMaxBodySize: "201mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
