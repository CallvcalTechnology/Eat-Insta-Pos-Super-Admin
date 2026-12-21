// From pos-business ee9e134 (next.config.ts), changed for the admin: security
// headers and no X-Powered-By (security review, M6), and standalone output for the
// Docker image (deploy/server); keep the rest in step.
import type { NextConfig } from "next";
import { execSync } from "node:child_process";
import { businessRedirects } from "./src/lib/business-redirects";
import { securityHeaders } from "./src/lib/security-headers";
import pkg from "./package.json";

// The commit this build came from: GIT_SHA in the Docker build (deploy.yml passes github.sha;
// .git is not in the image), else the checkout's HEAD, else nothing.
function buildSha(): string {
  if (process.env.GIT_SHA) return process.env.GIT_SHA;
  try {
    return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
}

const nextConfig: NextConfig = {
  // The Docker image runs .next/standalone/server.js: only the files the server
  // actually loads, not the whole node_modules (deploy/server, Dockerfile).
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Shown at the foot of the sidebar (src/lib/build-info.ts).
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    NEXT_PUBLIC_BUILD_SHA: buildSha(),
  },
  // Everything is under Business management (owner, 2026-12-21): the store sections' addresses open
  // the business they were about. The query (a sales section or period) is carried over by Next.
  async redirects() {
    return businessRedirects;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({
          apiBase: process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") || "http://localhost:4210",
          googleClientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
          dev: process.env.NODE_ENV === "development",
        }),
      },
    ];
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
