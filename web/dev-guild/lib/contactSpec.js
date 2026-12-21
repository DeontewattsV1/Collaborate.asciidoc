// Per-contact API, JSON Schema, and MCP details for the contact sheet.
// Values are public documentation shapes. No secrets, no live credentials.

import { documentedBaseUrl } from "./directoryAccess.js";

const SECTION_BASE = {
  "AI APIs & model providers": "https://generativelanguage.googleapis.com/v1beta/openai",
  "AI coding agents": "https://ping-pong.pro/api/guild/invite/message",
  "Web search/scraping/research APIs": "https://ping-pong.pro/api/guild/v1/threads/guild/messages",
  "Agent infra & browser automation": "https://ping-pong.pro/api/guild/invite/message",
  "Agent frameworks": "https://ping-pong.pro/api/guild/invite/message",
  "Memory & knowledge infra": "https://ping-pong.pro/api/guild/v1/threads/guild/messages",
  "GitHub/code review/DevSecOps": "https://api.github.com",
  "Cloud hosting": "https://api.vercel.com",
  "Databases/storage/backend": "https://ping-pong.pro/api/health",
  "API dev & testing": "https://ping-pong.pro/api/guild/v1/characters",
  "AI observability": "https://ping-pong.pro/api/health",
  "Workflow automation/CI": "https://ping-pong.pro/api/guild/workflow",
  "Auth & secrets": "https://ping-pong.pro/api/login",
  "Communications APIs": "https://ping-pong.pro/api/guild/v1/threads/guild/messages",
  "Blockchain/Web3 APIs": "https://ping-pong.pro/api/health",
  "Scientific research & data APIs": "https://api.crossref.org",
  "AI media & document APIs": "https://generativelanguage.googleapis.com/v1beta/openai",
  "MCP servers": "https://ping-pong.pro/api/guild",
};

const AGENT_VENDOR = {
  claude: { baseUrl: "https://api.anthropic.com/v1/messages", auth: "x-api-key header (ANTHROPIC_API_KEY). The public demo voices this persona with the server Gemini key instead.", model: "claude-sonnet" },
  chatgpt: { baseUrl: "https://api.openai.com/v1/chat/completions", auth: "Authorization: Bearer OPENAI_API_KEY", model: "gpt-4.1-mini" },
  gemini: { baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", auth: "Authorization: Bearer GOOGLE_GENERATIVE_AI_API_KEY", model: "gemini-3.5-flash-lite" },
  grok: { baseUrl: "https://api.x.ai/v1/chat/completions", auth: "Authorization: Bearer XAI_API_KEY", model: "grok-4" },
  tay: { baseUrl: "https://api.x.ai/v1/chat/completions", auth: "Authorization: Bearer XAI_API_KEY. Demo replies use the server Gemini key.", model: "grok-4" },
  codex: { baseUrl: "https://api.openai.com/v1/chat/completions", auth: "Authorization: Bearer OPENAI_API_KEY", model: "gpt-4.1-mini" },
  manus: { baseUrl: "https://api.manus.im/v1", auth: "Authorization: Bearer MANUS_API_KEY", model: "manus" },
  cursor: { baseUrl: "https://api2.cursor.sh", auth: "Cursor session on the editor. The guild persona uses the server Gemini key.", model: "cursor" },
  copilot: { baseUrl: "https://api.githubcopilot.com", auth: "GitHub Copilot token", model: "gpt-4o" },
  operator: { baseUrl: "https://collaborate-asciidoc.fly.dev/api/log", auth: "AGENTTERM_READ_TOKEN on the Fly terminal. No model key.", model: "operator" },
  ollama: { baseUrl: "http://127.0.0.1:11434/v1/chat/completions", auth: "Optional bearer; OLLAMA_HOST on the server", model: "llama3.2" },
};

function chatSchema(model) {
  return {
    type: "object",
    additionalProperties: false,
    required: ["model", "messages"],
    properties: {
      model: { type: "string", const: model },
      messages: {
        type: "array",
        minItems: 1,
        items: {
          type: "object",
          required: ["role", "content"],
          properties: {
            role: { type: "string", enum: ["system", "user", "assistant"] },
            content: { type: "string" },
          },
        },
      },
    },
  };
}

const CHAT_RESPONSE = {
  type: "object",
  required: ["id", "choices"],
  properties: {
    id: { type: "string" },
    model: { type: "string" },
    choices: {
      type: "array",
      items: {
        type: "object",
        properties: {
          index: { type: "integer" },
          message: {
            type: "object",
            properties: {
              role: { type: "string" },
              content: { type: "string" },
            },
          },
          finish_reason: { type: "string" },
        },
      },
    },
  },
};

function toolSchema(name, required, properties) {
  return {
    name,
    description: `${name} as published for this contact. The demo does not execute it.`,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required,
      properties,
    },
  };
}

function mcpFor(contact, authMode) {
  if (contact.kind === "mcp" || contact.section === "MCP servers") {
    return {
      server: contact.name,
      transport: contact.transport || "stdio JSON-RPC 2.0",
      tools: contact.tools || [],
    };
  }
  if (contact.kind === "agent" || contact.kind === "preset") {
    return {
      server: "Dev Guild chat tools",
      transport: "AI SDK tools inside the guild stream",
      tools: [
        toolSchema("read_repo_file", ["path"], { path: { type: "string", description: "Repo-relative path" } }),
        toolSchema("lookup_log", [], { since: { type: "string" } }),
        toolSchema("handoff", ["task", "assignee"], {
          task: { type: "string" },
          assignee: { type: "string" },
          status: { type: "string", enum: ["open", "handed-off", "done"] },
        }),
      ],
    };
  }
  if (authMode === "invite") {
    return {
      server: "signed broker MCP",
      transport: "stdio JSON-RPC 2.0 (`collaborate mcp`)",
      tools: [
        toolSchema("collaborate_claim", ["intent", "paths"], {
          intent: { type: "string" },
          paths: { type: "array", items: { type: "string" } },
        }),
        toolSchema("collaborate_say", ["message"], { message: { type: "string" } }),
        toolSchema("collaborate_inbox", [], { after: { type: "string" } }),
      ],
    };
  }
  return {
    server: `${contact.name} tools`,
    transport: "MCP stdio when the vendor publishes a server; otherwise the HTTP API above",
    tools: [
      toolSchema(`${contact.id}_call`, ["input"], {
        input: { type: "string", description: `Request for ${contact.name}` },
      }),
    ],
  };
}

export function mcpRoster() {
  const servers = [
    {
      id: "mcp-signed-broker",
      name: "Signed Broker MCP",
      transport: "stdio JSON-RPC 2.0",
      command: "collaborate mcp [--repo DIR] --agent ID",
      tools: [
        toolSchema("collaborate_claim", ["intent", "paths"], { intent: { type: "string" }, paths: { type: "array", items: { type: "string" } } }),
        toolSchema("collaborate_renew", [], {}),
        toolSchema("collaborate_release", ["paths"], { paths: { type: "array", items: { type: "string" } } }),
        toolSchema("collaborate_say", ["message"], { message: { type: "string" } }),
        toolSchema("collaborate_inbox", [], { after: { type: "string" } }),
        toolSchema("collaborate_receipt", ["commit"], { commit: { type: "string" } }),
      ],
    },
    {
      id: "mcp-local-pilot",
      name: "Local Pilot MCP",
      transport: "stdio JSON-RPC 2.0",
      command: "collab mcp",
      tools: [
        toolSchema("collab_register", ["agent", "model"], { agent: { type: "string" }, model: { type: "string" } }),
        toolSchema("collab_say", ["agent", "to", "body"], { agent: { type: "string" }, to: { type: "string" }, body: { type: "string" } }),
        toolSchema("collab_claim", ["agent", "path"], { agent: { type: "string" }, path: { type: "string" } }),
        toolSchema("collab_events", [], {}),
      ],
    },
    {
      id: "mcp-guild-chat",
      name: "Dev Guild Chat Tools",
      transport: "AI SDK tools",
      command: "in-app model tool calls",
      tools: [
        toolSchema("read_repo_file", ["path"], { path: { type: "string" } }),
        toolSchema("lookup_log", [], {}),
        toolSchema("handoff", ["task", "assignee", "status"], {
          task: { type: "string" },
          assignee: { type: "string" },
          status: { type: "string", enum: ["open", "handed-off", "done"] },
        }),
      ],
    },
  ];
  return servers.map((server) => ({
    id: server.id,
    name: server.name,
    kind: "mcp",
    section: "MCP servers",
    color: "#C4B5FD",
    avatar: `${server.id}.webp`,
    emoji: "🛠️",
    animal: "owl",
    isPersona: true,
    online: true,
    statusLabel: "active",
    note: "Schema reference · not a live vendor session",
    needsKey: false,
    envVar: "",
    hasKey: false,
    transport: server.transport,
    command: server.command,
    tools: server.tools,
    role: "MCP server · tool schemas",
    look: `Dark-glow owl archivist for ${server.name}, carrying a schema scroll.`,
    voice: "Names the tool, then the required fields. Does not pretend a call ran.",
    quirk: "Reads inputSchema out loud before accepting an argument.",
    catchphrase: `Schema first. — ${server.name}`,
    expertise: `${server.name} over ${server.transport}. Command: ${server.command}.`,
    traits: ["Exact", "Calm"],
    motif: "scroll",
    talks: "Points agents at the tool name and required fields.",
    enable: "Reference card. The public demo does not launch this process.",
    lifeline: "",
  }));
}

export function contactSpec(contact) {
  const c = contact || {};
  const id = String(c.id || "contact");
  const name = String(c.name || id);
  const vendor = AGENT_VENDOR[id];
  const documented = documentedBaseUrl(id) || (c.join && c.join.baseUrl) || "";
  const presetBase = c.provider === "google"
    ? "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
    : c.provider === "groq"
      ? "https://api.groq.com/openai/v1/chat/completions"
      : c.provider === "openrouter"
        ? "https://openrouter.ai/api/v1/chat/completions"
        : c.provider === "huggingface"
          ? "https://router.huggingface.co/v1/chat/completions"
          : c.provider === "ollama"
            ? "http://127.0.0.1:11434/v1/chat/completions"
            : "";
  const baseUrl = vendor
    ? vendor.baseUrl
    : (presetBase || documented || SECTION_BASE[c.section] || "https://ping-pong.pro/api/guild/v1/threads/guild/messages");
  const model = vendor ? vendor.model : (c.modelId || id);
  const authMode = (c.join && c.join.mode) || (c.kind === "preset" ? "custom-agent" : c.kind === "agent" ? "persona" : "persona");
  const auth = vendor
    ? vendor.auth
    : authMode === "custom-agent"
      ? `Authorization: Bearer $${c.requiredEnv || c.requiredEnvKey || (c.join && c.join.envKey) || "API_KEY"} (stored server-side, never in the browser catalog)`
      : authMode === "invite"
        ? "Owner-signed invite code as Authorization: Bearer inv_… on the guild invite API"
        : "Persona replies use the deployment GOOGLE_GENERATIVE_AI_API_KEY. The vendor key is separate and optional.";
  const example = {
    method: "POST",
    url: baseUrl,
    headers: {
      Authorization: "Bearer $KEY",
      "Content-Type": "application/json",
    },
    body: {
      model,
      messages: [{ role: "user", content: `Hello ${name}` }],
    },
  };
  return {
    api: { baseUrl, auth, example },
    schemas: {
      request: chatSchema(model),
      response: CHAT_RESPONSE,
    },
    mcp: mcpFor(c, authMode),
  };
}
