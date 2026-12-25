import { redirects, rewrites } from "./addresses.mjs";

/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === "production";

// Krama Home's own server. Written here once: the pages may call this address
// and their own, and no other.
const API = isProd ? "https://api.home.zetta-metrics.com" : "http://localhost:8000";

// Everything loads from this app's own address. Next.js writes small inline
// scripts into its pages, so script-src allows inline; 'unsafe-eval' is only
// for the development server.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  `connect-src 'self' ${API}${isProd ? "" : " ws:"}`,
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "frame-src 'none'",
].join("; ");

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_API: API,
    // The commit this was built from, so a fault can be found in the right version.
    NEXT_PUBLIC_BUILD: (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7),
  },
  async redirects() {
    return redirects;
  },
  async rewrites() {
    return rewrites;
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // An outline on sample data: search engines must not list it. Removed at launch (H9).
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
