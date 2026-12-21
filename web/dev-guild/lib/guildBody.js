import { GuardError, MAX_BODY_BYTES, readJsonLimited } from "./secrets/guard.js";

// Chat JSON is small; the stream route also carries up to four base64
// attachments (images 1.5 MB, PDFs 2 MB). 12 MiB covers that envelope
// without accepting unbounded bodies.
export const GUILD_STREAM_MAX_BODY_BYTES = 12 * 1024 * 1024;
export const GUILD_PROXY_MAX_BODY_BYTES = MAX_BODY_BYTES;
// Invite messages already cap at 4000 characters; keep owner chat in the
// same range so a single POST cannot flood the transcript or the model.
export const GUILD_MAX_MESSAGE_CHARS = 4000;

export async function readGuildJson(request, maxBytes = GUILD_PROXY_MAX_BODY_BYTES) {
  return readJsonLimited(request, maxBytes);
}

export function guildBodyError(err) {
  if (err instanceof GuardError) return { error: err.message, status: err.status };
  return { error: "bad json", status: 400 };
}

export function assertMessageLength(text, max = GUILD_MAX_MESSAGE_CHARS) {
  if (String(text || "").length > max) throw new GuardError(413, "message too long");
}
