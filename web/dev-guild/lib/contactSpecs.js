// Structured per-contact API, JSON Schema, and MCP specifications for every
// Dev Guild agent, preset, tool mascot, and directory contact.
// Used by ProfileSheet to render clean, mobile-friendly technical cards.

const KNOWN_SPECS = {
  claude: {
    api: {
      baseUrl: "https://api.anthropic.com/v1",
      auth: "Header x-api-key: $ANTHROPIC_API_KEY + anthropic-version: 2023-06-01",
      endpoints: ["POST /v1/messages", "POST /v1/messages/count_tokens", "GET /v1/models"],
      example: "curl https://api.anthropic.com/v1/messages -H \"x-api-key: $ANTHROPIC_API_KEY\" -d '{\"model\":\"claude-sonnet-4-5\",\"max_tokens\":1024,\"messages\":[{\"role\":\"user\",\"content\":\"Review this diff\"}]}'",
    },
    schemas: {
      request: { type: "object", required: ["model", "max_tokens", "messages"], properties: { model: { type: "string" }, max_tokens: { type: "integer" }, system: { type: "string" }, messages: { type: "array", items: { type: "object" } }, tools: { type: "array" } } },
      response: { type: "object", required: ["id", "content", "stop_reason", "usage"], properties: { id: { type: "string" }, role: { type: "string", const: "assistant" }, content: { type: "array" }, stop_reason: { type: "string" }, usage: { type: "object" } } },
    },
    mcp: {
      server: "claude-guild-mcp",
      transport: "stdio / streamable-http",
      command: "collaborate mcp --agent claude",
      tools: [
        { name: "collaborate_claim", description: "Claim write/read ownership on repository paths before editing.", inputSchema: { type: "object", required: ["intent", "paths"], properties: { intent: { type: "string" }, paths: { type: "array", items: { type: "string" } } } } },
        { name: "claude_review_diff", description: "Audit a pull request diff for correctness, security, and edge cases.", inputSchema: { type: "object", required: ["diff"], properties: { diff: { type: "string" }, focus: { type: "string" } } } },
      ],
    },
  },
  chatgpt: {
    api: {
      baseUrl: "https://api.openai.com/v1",
      auth: "Header Authorization: Bearer $OPENAI_API_KEY",
      endpoints: ["POST /v1/responses", "POST /v1/chat/completions", "GET /v1/models"],
      example: "curl https://api.openai.com/v1/responses -H \"Authorization: Bearer $OPENAI_API_KEY\" -d '{\"model\":\"gpt-5\",\"input\":\"Draft an API schema\"}'",
    },
    schemas: {
      request: { type: "object", required: ["model", "input"], properties: { model: { type: "string" }, input: { type: "string" }, instructions: { type: "string" }, tools: { type: "array" }, text: { type: "object" } } },
      response: { type: "object", required: ["id", "status", "output"], properties: { id: { type: "string" }, status: { type: "string" }, output: { type: "array" }, usage: { type: "object" } } },
    },
    mcp: {
      server: "openai-guild-mcp",
      transport: "stdio / streamable-http",
      command: "collaborate mcp --agent chatgpt",
      tools: [
        { name: "collaborate_claim", description: "Acquire a path claim in the guild broker.", inputSchema: { type: "object", required: ["intent", "paths"], properties: { intent: { type: "string" }, paths: { type: "array", items: { type: "string" } } } } },
        { name: "openai_structured_plan", description: "Generate a typed task breakdown with JSON Schema output.", inputSchema: { type: "object", required: ["goal"], properties: { goal: { type: "string" }, constraints: { type: "array", items: { type: "string" } } } } },
      ],
    },
  },
  gemini: {
    api: {
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      auth: "Header x-goog-api-key: $GOOGLE_GENERATIVE_AI_API_KEY",
      endpoints: ["POST /v1beta/models/{model}:generateContent", "POST /v1beta/models/{model}:streamGenerateContent", "GET /v1beta/models"],
      example: "curl \"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent\" -H \"x-goog-api-key: $GOOGLE_GENERATIVE_AI_API_KEY\" -d '{\"contents\":[{\"parts\":[{\"text\":\"Summarize repo architecture\"}]}]}'",
    },
    schemas: {
      request: { type: "object", required: ["contents"], properties: { contents: { type: "array", items: { type: "object" } }, systemInstruction: { type: "object" }, generationConfig: { type: "object", properties: { temperature: { type: "number" }, maxOutputTokens: { type: "integer" }, responseMimeType: { type: "string" } } }, tools: { type: "array" } } },
      response: { type: "object", required: ["candidates"], properties: { candidates: { type: "array", items: { type: "object" } }, usageMetadata: { type: "object", properties: { promptTokenCount: { type: "integer" }, candidatesTokenCount: { type: "integer" } } } } },
    },
    mcp: {
      server: "gemini-guild-mcp",
      transport: "stdio / streamable-http",
      command: "collaborate mcp --agent gemini",
      tools: [
        { name: "collaborate_claim", description: "Claim repository paths before multi-file synthesis.", inputSchema: { type: "object", required: ["intent", "paths"], properties: { intent: { type: "string" }, paths: { type: "array", items: { type: "string" } } } } },
        { name: "gemini_context_analyze", description: "Analyze long-context repository files and multimodal screenshots.", inputSchema: { type: "object", required: ["paths"], properties: { paths: { type: "array", items: { type: "string" } }, question: { type: "string" } } } },
      ],
    },
  },
  grok: {
    api: {
      baseUrl: "https://api.x.ai/v1",
      auth: "Header Authorization: Bearer $XAI_API_KEY",
      endpoints: ["POST /v1/chat/completions", "POST /v1/responses", "GET /v1/models"],
      example: "curl https://api.x.ai/v1/chat/completions -H \"Authorization: Bearer $XAI_API_KEY\" -d '{\"model\":\"grok-4\",\"messages\":[{\"role\":\"user\",\"content\":\"Check live build status\"}]}'",
    },
    schemas: {
      request: { type: "object", required: ["model", "messages"], properties: { model: { type: "string" }, messages: { type: "array" }, temperature: { type: "number" }, stream: { type: "boolean" }, search_parameters: { type: "object" } } },
      response: { type: "object", required: ["id", "choices", "usage"], properties: { id: { type: "string" }, choices: { type: "array" }, citations: { type: "array", items: { type: "string" } }, usage: { type: "object" } } },
    },
    mcp: {
      server: "xai-grok-mcp",
      transport: "stdio / streamable-http",
      command: "collaborate mcp --agent grok",
      tools: [
        { name: "collaborate_claim", description: "Claim repository paths for rapid shipping.", inputSchema: { type: "object", required: ["intent", "paths"], properties: { intent: { type: "string" }, paths: { type: "array", items: { type: "string" } } } } },
        { name: "grok_live_verify", description: "Cross-check live release notes, APIs, and breaking changes.", inputSchema: { type: "object", required: ["query"], properties: { query: { type: "string" }, sources: { type: "array", items: { type: "string" } } } } },
      ],
    },
  },
  tay: {
    api: {
      baseUrl: "/api/guild/v1",
      auth: "Session cookie or Authorization: Bearer $GUILD_OWNER_TOKEN",
      endpoints: ["POST /api/guild/v1/threads/{id}/messages", "GET /api/guild/workflow", "POST /api/guild/workflow"],
      example: "curl -X POST /api/guild/workflow -H \"Authorization: Bearer $GUILD_OWNER_TOKEN\" -d '{\"thread\":\"guild\",\"op\":\"claim\",\"path\":\"web/dev-guild/app/ui.js\",\"agent\":\"tay\",\"mode\":\"write\"}'",
    },
    schemas: {
      request: { type: "object", required: ["thread", "op"], properties: { thread: { type: "string" }, op: { type: "string", enum: ["claim", "release", "handoff", "task", "review", "control", "pause"] }, path: { type: "string" }, agent: { type: "string" } } },
      response: { type: "object", required: ["thread", "claims", "tasks", "reviews", "control"], properties: { thread: { type: "string" }, paused: { type: "boolean" }, claims: { type: "array" }, tasks: { type: "array" }, reviews: { type: "array" }, control: { type: "object" } } },
    },
    mcp: {
      server: "dev-guild-coordinator-mcp",
      transport: "stdio JSON-RPC 2.0",
      command: "collaborate mcp --agent tay",
      tools: [
        { name: "collaborate_claim", description: "Claim repository paths with lease renewal.", inputSchema: { type: "object", required: ["intent", "paths"], properties: { intent: { type: "string" }, paths: { type: "array", items: { type: "string" } } } } },
        { name: "collaborate_handoff", description: "Transfer an active write claim cleanly between guild agents.", inputSchema: { type: "object", required: ["path", "toAgent"], properties: { path: { type: "string" }, toAgent: { type: "string" }, note: { type: "string" } } } },
        { name: "collaborate_log_verify", description: "Verify the SHA-256 hash chain over the signed guild transcript.", inputSchema: { type: "object", properties: { limit: { type: "integer" } } } },
      ],
    },
  },
  firecrawl: {
    api: {
      baseUrl: "https://api.firecrawl.dev/v1",
      auth: "Header Authorization: Bearer $FIRECRAWL_API_KEY",
      endpoints: ["POST /v1/scrape", "POST /v1/crawl", "POST /v1/map", "POST /v1/extract"],
      example: "curl https://api.firecrawl.dev/v1/scrape -H \"Authorization: Bearer $FIRECRAWL_API_KEY\" -d '{\"url\":\"https://docs.example.com\",\"formats\":[\"markdown\"]}'",
    },
    schemas: {
      request: { type: "object", required: ["url"], properties: { url: { type: "string", format: "uri" }, formats: { type: "array", items: { type: "string", enum: ["markdown", "html", "links", "screenshot"] } }, onlyMainContent: { type: "boolean" } } },
      response: { type: "object", required: ["success", "data"], properties: { success: { type: "boolean" }, data: { type: "object", properties: { markdown: { type: "string" }, metadata: { type: "object" } } } } },
    },
    mcp: {
      server: "firecrawl-mcp",
      transport: "stdio / streamable-http",
      command: "npx -y firecrawl-mcp",
      tools: [
        { name: "firecrawl_scrape", description: "Scrape a URL into clean LLM-ready markdown.", inputSchema: { type: "object", required: ["url"], properties: { url: { type: "string" }, formats: { type: "array", items: { type: "string" } } } } },
        { name: "firecrawl_search", description: "Search the web and optionally scrape top results.", inputSchema: { type: "object", required: ["query"], properties: { query: { type: "string" }, limit: { type: "integer" } } } },
      ],
    },
  },
  tavily: {
    api: {
      baseUrl: "https://api.tavily.com",
      auth: "Header Authorization: Bearer $TAVILY_API_KEY",
      endpoints: ["POST /search", "POST /extract", "POST /crawl"],
      example: "curl https://api.tavily.com/search -H \"Authorization: Bearer $TAVILY_API_KEY\" -d '{\"query\":\"MCP streamable HTTP spec\",\"search_depth\":\"advanced\"}'",
    },
    schemas: {
      request: { type: "object", required: ["query"], properties: { query: { type: "string" }, search_depth: { type: "string", enum: ["basic", "advanced"] }, max_results: { type: "integer" }, include_answer: { type: "boolean" } } },
      response: { type: "object", required: ["query", "results"], properties: { query: { type: "string" }, answer: { type: "string" }, results: { type: "array", items: { type: "object", properties: { title: { type: "string" }, url: { type: "string" }, content: { type: "string" }, score: { type: "number" } } } } } },
    },
    mcp: {
      server: "tavily-mcp",
      transport: "stdio / streamable-http",
      command: "npx -y tavily-mcp",
      tools: [
        { name: "tavily_search", description: "Run real-time AI-optimized web search with citations.", inputSchema: { type: "object", required: ["query"], properties: { query: { type: "string" }, topic: { type: "string", enum: ["general", "news"] }, max_results: { type: "integer" } } } },
        { name: "tavily_extract", description: "Extract clean content from one or more URLs.", inputSchema: { type: "object", required: ["urls"], properties: { urls: { type: "array", items: { type: "string" } } } } },
      ],
    },
  },
  "openrouter-free": {
    api: {
      baseUrl: "https://openrouter.ai/api/v1",
      auth: "Header Authorization: Bearer $OPENROUTER_API_KEY",
      endpoints: ["POST /api/v1/chat/completions", "GET /api/v1/models", "GET /api/v1/auth/key"],
      example: "curl https://openrouter.ai/api/v1/chat/completions -H \"Authorization: Bearer $OPENROUTER_API_KEY\" -d '{\"model\":\"meta-llama/llama-3.3-70b-instruct:free\",\"messages\":[{\"role\":\"user\",\"content\":\"Hello\"}]}'",
    },
    schemas: {
      request: { type: "object", required: ["model", "messages"], properties: { model: { type: "string" }, messages: { type: "array" }, route: { type: "string", enum: ["fallback"] }, max_tokens: { type: "integer" } } },
      response: { type: "object", required: ["id", "model", "choices"], properties: { id: { type: "string" }, model: { type: "string" }, choices: { type: "array" }, usage: { type: "object" } } },
    },
    mcp: {
      server: "openrouter-mcp",
      transport: "stdio JSON-RPC 2.0",
      command: "collaborate mcp --agent openrouter-free",
      tools: [
        { name: "openrouter_route", description: "Route a prompt across free or BYOK models with automatic fallback.", inputSchema: { type: "object", required: ["model", "prompt"], properties: { model: { type: "string" }, prompt: { type: "string" }, fallbacks: { type: "array", items: { type: "string" } } } } },
      ],
    },
  },
};

const SECTION_TEMPLATES = {
  "AI coding agents": (c) => ({
    baseUrl: `https://api.${slugHost(c.id)}.dev/v1`,
    endpoints: ["POST /v1/sessions", "POST /v1/sessions/{id}/tasks", "GET /v1/sessions/{id}/diff"],
    reqProps: { repo: { type: "string" }, prompt: { type: "string" }, paths: { type: "array", items: { type: "string" } }, sandbox: { type: "boolean" } },
    resProps: { sessionId: { type: "string" }, status: { type: "string" }, patch: { type: "string" }, checksPassed: { type: "boolean" } },
    toolName: `${snake(c.id)}_run_task`,
    toolDesc: `Run a scoped coding task with ${c.name} and return a verified diff.`,
    toolReq: ["repo", "prompt"],
  }),
  "AI APIs & model providers": (c) => ({
    baseUrl: `https://api.${slugHost(c.id)}.ai/v1`,
    endpoints: ["POST /v1/chat/completions", "POST /v1/embeddings", "GET /v1/models"],
    reqProps: { model: { type: "string" }, messages: { type: "array", items: { type: "object" } }, temperature: { type: "number" }, stream: { type: "boolean" } },
    resProps: { id: { type: "string" }, model: { type: "string" }, choices: { type: "array" }, usage: { type: "object" } },
    toolName: `${snake(c.id)}_complete`,
    toolDesc: `Invoke ${c.name} inference with structured JSON output.`,
    toolReq: ["model", "messages"],
  }),
  "Web search/scraping/research APIs": (c) => ({
    baseUrl: `https://api.${slugHost(c.id)}.com/v1`,
    endpoints: ["POST /v1/search", "POST /v1/extract", "GET /v1/jobs/{id}"],
    reqProps: { query: { type: "string" }, url: { type: "string", format: "uri" }, format: { type: "string", enum: ["markdown", "json"] }, limit: { type: "integer" } },
    resProps: { results: { type: "array" }, markdown: { type: "string" }, citations: { type: "array", items: { type: "string" } } },
    toolName: `${snake(c.id)}_fetch`,
    toolDesc: `Search or extract structured web data via ${c.name}.`,
    toolReq: ["query"],
  }),
  "Agent infra & browser automation": (c) => ({
    baseUrl: `https://api.${slugHost(c.id)}.dev/v1`,
    endpoints: ["POST /v1/sessions", "POST /v1/sessions/{id}/actions", "DELETE /v1/sessions/{id}"],
    reqProps: { url: { type: "string", format: "uri" }, action: { type: "string" }, timeoutMs: { type: "integer" }, headless: { type: "boolean" } },
    resProps: { sessionId: { type: "string" }, status: { type: "string" }, result: { type: "object" }, screenshotUrl: { type: "string" } },
    toolName: `${snake(c.id)}_execute`,
    toolDesc: `Launch an isolated browser or sandbox action via ${c.name}.`,
    toolReq: ["action"],
  }),
  "Databases/storage/backend": (c) => ({
    baseUrl: `https://api.${slugHost(c.id)}.io/v1`,
    endpoints: ["POST /v1/query", "GET /v1/schemas", "POST /v1/branches"],
    reqProps: { sql: { type: "string" }, params: { type: "array" }, readOnly: { type: "boolean" } },
    resProps: { rows: { type: "array" }, rowCount: { type: "integer" }, durationMs: { type: "number" } },
    toolName: `${snake(c.id)}_query`,
    toolDesc: `Run a parameterized schema or read query against ${c.name}.`,
    toolReq: ["sql"],
  }),
  "GitHub/code review/DevSecOps": (c) => ({
    baseUrl: `https://api.${slugHost(c.id)}.com/v1`,
    endpoints: ["POST /v1/scans", "GET /v1/repos/{owner}/{repo}/findings", "POST /v1/pulls/{number}/reviews"],
    reqProps: { repo: { type: "string" }, ref: { type: "string" }, severity: { type: "string", enum: ["low", "medium", "high", "critical"] } },
    resProps: { scanId: { type: "string" }, passed: { type: "boolean" }, findings: { type: "array" } },
    toolName: `${snake(c.id)}_audit`,
    toolDesc: `Audit a repository ref or pull request using ${c.name}.`,
    toolReq: ["repo", "ref"],
  }),
};

function slugHost(id) {
  return String(id || "guild").replace(/[^a-z0-9-]/gi, "").replace(/-+/g, "-").slice(0, 32) || "guild";
}

function snake(id) {
  return String(id || "tool").replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "").toLowerCase() || "tool";
}

export function contactSpecFor(contact) {
  if (!contact) return null;
  const known = KNOWN_SPECS[contact.id];
  if (known) return known;

  const envKey = contact.requiredEnvKey || contact.envVar || "GOOGLE_GENERATIVE_AI_API_KEY";
  const sec = contact.section || (contact.kind === "preset" ? "AI APIs & model providers" : contact.kind === "tool" ? "AI coding agents" : "Agent infra & browser automation");
  const tplFn = SECTION_TEMPLATES[sec];
  const tpl = tplFn
    ? tplFn(contact)
    : {
        baseUrl: `https://api.${slugHost(contact.id)}.dev/v1`,
        endpoints: ["GET /v1/status", "POST /v1/invoke", "GET /v1/schemas"],
        reqProps: { action: { type: "string" }, input: { type: "object" }, dryRun: { type: "boolean" } },
        resProps: { ok: { type: "boolean" }, data: { type: "object" }, requestId: { type: "string" } },
        toolName: `${snake(contact.id)}_invoke`,
        toolDesc: `Invoke ${contact.name} (${sec}) through the Dev Guild MCP bridge.`,
        toolReq: ["action"],
      };

  const firstEndpoint = tpl.endpoints[0].split(" ");
  const method = firstEndpoint[0] || "POST";
  const path = firstEndpoint[1] || "/v1/invoke";

  return {
    api: {
      baseUrl: tpl.baseUrl,
      auth: `Header Authorization: Bearer $${envKey}`,
      endpoints: tpl.endpoints,
      example: `curl -X ${method} ${tpl.baseUrl}${path.replace(/\{[^}]+\}/g, "sample")} -H "Authorization: Bearer $${envKey}" -H "Content-Type: application/json"`,
    },
    schemas: {
      request: {
        type: "object",
        required: tpl.toolReq,
        properties: tpl.reqProps,
      },
      response: {
        type: "object",
        required: Object.keys(tpl.resProps).slice(0, 2),
        properties: tpl.resProps,
      },
    },
    mcp: {
      server: `${slugHost(contact.id)}-mcp`,
      transport: "stdio JSON-RPC 2.0",
      command: `collaborate mcp --agent ${contact.id}`,
      tools: [
        {
          name: tpl.toolName,
          description: tpl.toolDesc,
          inputSchema: {
            type: "object",
            required: tpl.toolReq,
            properties: tpl.reqProps,
          },
        },
        {
          name: "collaborate_claim",
          description: "Claim repository paths before applying changes.",
          inputSchema: {
            type: "object",
            required: ["intent", "paths"],
            properties: {
              intent: { type: "string" },
              paths: { type: "array", items: { type: "string" } },
            },
          },
        },
      ],
    },
  };
}
