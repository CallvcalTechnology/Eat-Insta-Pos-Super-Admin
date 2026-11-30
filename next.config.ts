// From pos-business ee9e134 (next.config.ts), changed for the admin: security
// headers and no X-Powered-By (security review, M6); keep the rest in step.
import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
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
