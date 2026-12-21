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
// - Endpoints that documented non-browser clients call with curl or a
//   script and that cannot run the BotID browser challenge:
//   POST /api/guild/invite/join and POST /api/guild/invite/message
//   (external agents, see docs/GUILD-DIRECTORY.md) and the bearer-token
//   /api/rooms/* identity API.
export const BOTID_PROTECTED_ROUTES = [
  { path: "/api/login", method: "POST" },
  { path: "/api/logout", method: "POST" },
  { path: "/api/guild/stream", method: "POST" },
  { path: "/api/guild/agents", method: "POST" },
  { path: "/api/guild/workflow", method: "POST" },
  { path: "/api/guild/secrets", method: "POST" },
  { path: "/api/guild/secrets/*", method: "POST" },
  // Catch-all proxy: POST /api/guild/v1/threads, /v1/group,
  // /v1/group/members, /v1/threads/:id/messages and reactions.
  { path: "/api/guild/v1/*", method: "POST" },
  // app/api/guild/[...path]/route.js calls rejectBot on every POST. The
  // coverage test rewrites the `[...path]` segment to `sample`, which is
  // /api/guild/sample and does not match /api/guild/v1/*. This pattern
  // covers that file. Invite route handlers still do not call rejectBot,
  // so non-browser clients of those routes are unchanged.
  { path: "/api/guild/*", method: "POST" },
];
