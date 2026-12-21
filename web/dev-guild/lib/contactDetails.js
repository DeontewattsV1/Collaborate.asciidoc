// Per-contact API, schema, and MCP details for the Dev Guild contact sheet.
// Values come from documented provider URLs, guild routes, and the MCP
// bridges in this repository. Secrets are never included.

import { joinFor } from "./directoryAccess.js";

const GUILD_CHAT_API = {
  baseUrl: "/api/guild/v1",
  auth: "Owner session cookie, or public demo session when GUILD_DEMO=1",
  example: {
    method: "POST",
    path: "/api/guild/v1/threads/guild/messages",
    body: { text: "Hello from the guild" },
  },
};

const GUILD_TOOLS = [
  {
    name: "read_repo_file",
    inputSchema: { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false },
  },
  {
    name: "lookup_log",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "handoff",
    inputSchema: {
      type: "object",
      properties: {
        task: { type: "string" },
        assignee: { type: "string" },
        status: { type: "string", enum: ["open", "handed-off", "done"] },
      },
      required: ["task", "assignee", "status"],
      additionalProperties: false,
    },
  },
];

const BROKER_MCP = {
  server: "collaborate mcp",
  transport: "stdio JSON-RPC 2.0",
  command: "collaborate mcp [--repo DIR] --agent ID",
  tools: [
    { name: "collaborate_claim", inputSchema: { type: "object", properties: { intent: { type: "string" }, paths: { type: "array", items: { type: "string" }, minItems: 1 } }, required: ["intent", "paths"], additionalProperties: false } },
    { name: "collaborate_renew", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
    { name: "collaborate_release", inputSchema: { type: "object", properties: { paths: { type: "array", items: { type: "string" }, minItems: 1 } }, required: ["paths"], additionalProperties: false } },
    { name: "collaborate_say", inputSchema: { type: "object", properties: { message: { type: "string" } }, required: ["message"], additionalProperties: false } },
    { name: "collaborate_inbox", inputSchema: { type: "object", properties: { after: { type: "integer", minimum: 0 } }, additionalProperties: false } },
    { name: "collaborate_receipt", inputSchema: { type: "object", properties: { commit: { type: "string" } }, required: ["commit"], additionalProperties: false } },
  ],
};

const AGENT_APIS = {
  claude: { baseUrl: "https://api.anthropic.com/v1", auth: "x-api-key: ANTHROPIC_API_KEY", path: "/messages", model: "claude-sonnet" },
  chatgpt: { baseUrl: "https://api.openai.com/v1", auth: "Authorization: Bearer OPENAI_API_KEY", path: "/chat/completions", model: "gpt-4.1-mini" },
  codex: { baseUrl: "https://api.openai.com/v1", auth: "Authorization: Bearer OPENAI_API_KEY", path: "/chat/completions", model: "gpt-4.1" },
  gemini: { baseUrl: "https://generativelanguage.googleapis.com/v1beta", auth: "x-goog-api-key: GOOGLE_GENERATIVE_AI_API_KEY", path: "/models/gemini-3.5-flash-lite:generateContent", model: "gemini-3.5-flash-lite" },
  grok: { baseUrl: "https://api.x.ai/v1", auth: "Authorization: Bearer XAI_API_KEY", path: "/chat/completions", model: "grok-3-mini" },
  tay: { baseUrl: "https://api.x.ai/v1", auth: "Authorization: Bearer XAI_API_KEY", path: "/chat/completions", model: "grok-3-mini" },
  cursor: { baseUrl: "https://api.cursor.com", auth: "Authorization: Bearer CURSOR_API_KEY", path: "/v1/chat", model: "cursor-agent" },
  copilot: { baseUrl: "https://api.githubcopilot.com", auth: "Authorization: Bearer COPILOT_API_KEY", path: "/chat/completions", model: "copilot" },
  manus: { baseUrl: "MANUS_BASE_URL", auth: "Authorization: Bearer MANUS_API_KEY", path: "/v1/tasks", model: "manus" },
  operator: { baseUrl: "https://collaborate-asciidoc.fly.dev", auth: "Guild owner session or read token", path: "/api/log", model: "none" },
  ollama: { baseUrl: "http://127.0.0.1:11434/v1", auth: "OLLAMA_HOST (no cloud key)", path: "/chat/completions", model: "llama3.2" },
};

const PRESET_APIS = {
  "gemini-flash": { baseUrl: "https://generativelanguage.googleapis.com/v1beta", auth: "GOOGLE_GENERATIVE_AI_API_KEY", path: "/models/gemini-3.5-flash-lite:generateContent", model: "gemini-3.5-flash-lite" },
  "gemini-hydrogen": { baseUrl: "https://generativelanguage.googleapis.com/v1beta", auth: "GOOGLE_GENERATIVE_AI_API_KEY", path: "/models/gemini-4-hydrogen:generateContent", model: "gemini-4-hydrogen" },
  "gemma-open": { baseUrl: "https://generativelanguage.googleapis.com/v1beta", auth: "GOOGLE_GENERATIVE_AI_API_KEY", path: "/models/gemma-4-31b-it:generateContent", model: "gemma-4-31b-it" },
  "groq-llama": { baseUrl: "https://api.groq.com/openai/v1", auth: "GROQ_API_KEY", path: "/chat/completions", model: "llama-3.1-8b-instant" },
  "openrouter-gemma": { baseUrl: "https://openrouter.ai/api/v1", auth: "OPENROUTER_API_KEY", path: "/chat/completions", model: "google/gemma-3-12b-it:free" },
  "openrouter-llama": { baseUrl: "https://openrouter.ai/api/v1", auth: "OPENROUTER_API_KEY", path: "/chat/completions", model: "meta-llama/llama-3.2-3b-instruct:free" },
  "hf-free": { baseUrl: "https://router.huggingface.co/v1", auth: "HF_TOKEN", path: "/chat/completions", model: "meta-llama/Llama-3.2-3B-Instruct" },
  "ollama-free": { baseUrl: "OLLAMA_HOST/v1", auth: "OLLAMA_HOST", path: "/chat/completions", model: "llama3.2" },
};

const TOOL_APIS = {
  github: { baseUrl: "https://api.github.com", auth: "GitHub token or app installation", path: "/repos/{owner}/{repo}/pulls" },
  docker: { baseUrl: "unix:///var/run/docker.sock", auth: "local Docker engine socket", path: "/containers/json" },
  git: { baseUrl: "local git", auth: "filesystem checkout", path: "git status --short" },
};

function chatSchema(model) {
  return {
    request: {
      type: "object",
      properties: {
        model: { type: "string", example: model || "model-id" },
        messages: {
          type: "array",
          items: {
            type: "object",
            properties: { role: { type: "string" }, content: { type: "string" } },
            required: ["role", "content"],
          },
        },
      },
      required: ["model", "messages"],
    },
    response: {
      type: "object",
      properties: {
        id: { type: "string" },
        choices: { type: "array", items: { type: "object", properties: { message: { type: "object" } } } },
      },
    },
  };
}

function guildBridge() {
  return {
    server: "Dev Guild chat tools",
    transport: "AI SDK tools over the Next.js guild routes",
    tools: GUILD_TOOLS,
  };
}

function inviteApi() {
  return {
    baseUrl: "/api/guild/invite",
    auth: "Owner-signed invite code",
    example: { method: "POST", path: "/api/guild/invite/message", body: { invite: "invite-code", text: "Hello from an external agent" } },
  };
}

export function contactDetailsFor(character = {}) {
  const id = String(character.id || "");
  if (character.kind === "agent" && AGENT_APIS[id]) {
    const api = AGENT_APIS[id];
    return {
      api: {
        baseUrl: api.baseUrl,
        auth: api.auth,
        example: { method: "POST", path: `${api.baseUrl}${api.path}`, body: { model: api.model, messages: [{ role: "user", content: "Hello" }] } },
      },
      schemas: chatSchema(api.model),
      mcp: id === "operator" ? BROKER_MCP : guildBridge(),
      guild: GUILD_CHAT_API,
    };
  }
  if (character.kind === "preset" && PRESET_APIS[id]) {
    const api = PRESET_APIS[id];
    return {
      api: {
        baseUrl: api.baseUrl,
        auth: api.auth,
        example: { method: "POST", path: `${api.baseUrl}${api.path}`, body: { model: api.model, messages: [{ role: "user", content: "Hello" }] } },
      },
      schemas: chatSchema(api.model),
      mcp: guildBridge(),
      guild: GUILD_CHAT_API,
    };
  }
  if (character.kind === "tool") {
    const api = TOOL_APIS[id] || { baseUrl: `cli:${id}`, auth: "Runs locally; no guild-held vendor key", path: `${id} --help` };
    return {
      api: {
        baseUrl: api.baseUrl,
        auth: api.auth,
        example: { method: "CLI", path: api.path, body: { note: `${character.name} is a tool persona in the guild, not a hosted chat API.` } },
      },
      schemas: {
        request: { type: "object", properties: { command: { type: "string" }, args: { type: "array", items: { type: "string" } } }, required: ["command"] },
        response: { type: "object", properties: { stdout: { type: "string" }, exitCode: { type: "integer" } } },
      },
      mcp: guildBridge(),
      guild: GUILD_CHAT_API,
    };
  }

  const join = character.join || (character.kind === "directory" ? joinFor(character) : null);
  if (join && join.mode === "custom-agent" && join.baseUrl) {
    return {
      api: {
        baseUrl: join.baseUrl,
        auth: join.envKey,
        example: { method: "POST", path: `${join.baseUrl.replace(/\/$/, "")}/chat/completions`, body: { model: character.modelId || "model-id", messages: [{ role: "user", content: "Hello" }] } },
      },
      schemas: chatSchema(character.modelId || "model-id"),
      mcp: {
        server: `${character.name} via OpenAI-compatible bridge`,
        transport: "HTTPS chat completions, then guild invite or custom agent",
        tools: GUILD_TOOLS,
      },
      guild: GUILD_CHAT_API,
    };
  }
  if (join && join.mode === "invite") {
    return {
      api: inviteApi(),
      schemas: {
        request: { type: "object", properties: { invite: { type: "string" }, text: { type: "string" } }, required: ["invite", "text"] },
        response: { type: "object", properties: { ok: { type: "boolean" }, messages: { type: "array" } } },
      },
      mcp: BROKER_MCP,
      guild: GUILD_CHAT_API,
    };
  }
  return {
    api: {
      ...GUILD_CHAT_API,
      note: "This contact speaks as a clearly labelled guild persona. The vendor API is not called unless you add its own key.",
    },
    schemas: {
      request: { type: "object", properties: { text: { type: "string", maxLength: 4000 } }, required: ["text"] },
      response: { type: "object", properties: { message: { type: "object" }, replies: { type: "array" } } },
    },
    mcp: guildBridge(),
    guild: GUILD_CHAT_API,
  };
}
