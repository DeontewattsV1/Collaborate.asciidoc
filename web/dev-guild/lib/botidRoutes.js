// Routes whose browser requests carry Vercel BotID headers.
//
// instrumentation-client.js passes this list to initBotId(), and the route
// handlers below call rejectBot() from lib/botid.js. Both sides must agree:
// a route that calls checkBotId() without being listed here gets no BotID
// headers from the browser, so real users would be treated as bots.
//
// Only interactive routes that the Dev Guild web UI calls with fetch are
// listed. Left out on purpose:
// - GET routes, including /api/health and other read-only checks.
// - OAuth callback endpoints (Apple POST form_post comes from appleid.apple.com).
// - Endpoints that documented non-browser clients call with curl or a
//   script and that cannot run the BotID browser challenge:
//   POST /api/guild/invite/join and POST /api/guild/invite/message
//   (external agents, see docs/GUILD-DIRECTORY.md) and the bearer-token
//   /api/rooms/* identity API.
export const BOTID_PROTECTED_ROUTES = [
  { path: "/api/login", method: "POST" },
  { path: "/api/logout", method: "POST" },
  { path: "/api/auth/otp/request", method: "POST" },
  { path: "/api/auth/otp/verify", method: "POST" },
  { path: "/api/integrations", method: "POST" },
  { path: "/api/guild/stream", method: "POST" },
  { path: "/api/guild/agents", method: "POST" },
  { path: "/api/guild/workflow", method: "POST" },
  { path: "/api/guild/secrets", method: "POST" },
  { path: "/api/guild/secrets/*", method: "POST" },
  // Catch-all proxy: POST /api/guild/v1/threads, /v1/group,
  // /v1/group/members, /v1/threads/:id/messages and reactions.
  // /api/guild/* also covers the catch-all file's sampled path
  // (/api/guild/sample) so browser requests to that handler carry BotID
  // headers. Invite join/message routes do not call rejectBot.
  { path: "/api/guild/v1/*", method: "POST" },
  { path: "/api/guild/*", method: "POST" },
];
