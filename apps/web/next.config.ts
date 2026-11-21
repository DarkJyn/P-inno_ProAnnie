import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// Env files live at the monorepo root (.env.local next to .env.example).
// forceReload is required: Next already loaded (and cached) apps/web's env before this runs.
// Variables already present in the real process environment are never overridden.
loadEnvConfig(path.resolve(process.cwd(), "../.."), process.env.NODE_ENV !== "production", undefined, true);

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (Dockerfile at repo root).
  output: "standalone",
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
  poweredByHeader: false,
  transpilePackages: ["@proannie/contracts", "@proannie/edukit", "@proannie/illustrator"],
};

export default nextConfig;
