import type { NextConfig } from "next";

/**
 * Security headers applied to every response.
 * CSP is intentionally not set here because Next.js inline scripts would need
 * nonces; add one via proxy.ts if your client requires a strict CSP.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  // Every page here is per-user and must reflect admin edits immediately,
  // so we use classic request-time rendering instead of Cache Components.
  cacheComponents: false,
  poweredByHeader: false,
  images: {
    // Allow logos hosted on Supabase Storage or any HTTPS host configured by the academy.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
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
