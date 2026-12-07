// From pos-business ee9e134 (next.config.ts), changed for the admin: security
// headers and no X-Powered-By (security review, M6), and standalone output for the
// Docker image (deploy/server); keep the rest in step.
import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  // The Docker image runs .next/standalone/server.js: only the files the server
  // actually loads, not the whole node_modules (deploy/server, Dockerfile).
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // The lists folded into Offline store management (owner, 2026-12-07); their record pages stay.
  async redirects() {
    return ["/installs", "/keys", "/restaurants"].map((source) => ({ source, destination: "/stores", permanent: false }));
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
