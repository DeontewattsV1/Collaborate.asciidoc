// Security headers for every route. Next.js injects inline bootstrap
// scripts, so script-src needs 'unsafe-inline' (no nonce middleware yet);
// everything else is same-origin only and framing is refused. form-action
// is same-origin only (sign-in posts to /api/login, which talks to Supabase
// from the server). The Fly proxy (fly/proxy.go) also adds HSTS, nosniff,
// X-Frame-Options, Referrer-Policy and Permissions-Policy to every
// response, including the agent terminal.
const isDev = process.env.NODE_ENV !== "production";

export const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "media-src 'self' blob:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

export const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" } : {}),
  // Keep the public Supabase/AWS CA bundle inside each serverless function
  // so lib/pgOptions.js can read it on Vercel (NODE_EXTRA_CA_CERTS is not
  // reliable there). The Fly image still uses NODE_EXTRA_CA_CERTS on /data.
  outputFileTracingIncludes: {
    "*": ["./certs/supabase-ca.crt"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Session, health, and auth JSON must not be stored by browsers or
      // shared caches. `no-store` is also safe for SSE (`/api/guild/stream`).
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
