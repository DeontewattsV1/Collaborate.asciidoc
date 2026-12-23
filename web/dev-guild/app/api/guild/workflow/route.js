import { cookies } from "next/headers";
import { checkGuildAuth, getOwnerToken } from "../../../../lib/auth.js";
import { isDemoMode } from "../../../../lib/demo.js";
import { readJsonLimited } from "../../../../lib/secrets/guard.js";
import { guard, json, secretError } from "../../../../lib/secrets/http.js";
import { appendLine, getMessages } from "../../../../lib/store.js";
import { viewerIdFromAuth } from "../../../../lib/social.js";
import {
  assertAllowed,
  activity,
  auditChain,
  deriveWorkflow,
  filesFrom,
  island,
  normalizeOp,
  summarize,
  WorkflowError,
} from "../../../../lib/workflow.js";
import { rejectBot } from "../../../../lib/botid.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const THREAD_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

async function context(request, bucket, limit) {
  const auth = checkGuildAuth({ jar: await cookies(), token: getOwnerToken(), authHeader: request.headers.get("authorization") });
  if (!auth.ok) throw new WorkflowError(auth.status, auth.error);
  guard(request, bucket, { cookieAuth: !request.headers.get("authorization"), limit });
  return auth;
}

function threadFor(auth, raw) {
  const thread = THREAD_RE.test(String(raw || "")) ? String(raw) : "guild";
  // Invited people and agents only ever see the group thread.
  return auth.role === "owner" || auth.role === "demo" ? thread : "guild";
}

async function snapshot(thread, auth, extra = {}) {
  const messages = isDemoMode() ? [] : await getMessages(thread, 0, undefined, viewerIdFromAuth(auth));
  const state = deriveWorkflow(messages);
  return { thread, role: auth.role, ...state, island: island(state), activity: activity(state), audit: auditChain(messages, { limit: 100 }), files: filesFrom(messages), ...extra };
}

// GET /api/guild/workflow?thread=guild — claims, tasks, reviews, pause,
// files and the recomputed audit chain, all derived from the transcript.
export async function GET(request) {
  try {
    const auth = await context(request, "workflow-read", 120);
    const thread = threadFor(auth, new URL(request.url).searchParams.get("thread"));
    return json(await snapshot(thread, auth));
  } catch (err) {
    return secretError(err);
  }
}

// POST /api/guild/workflow {thread, op, ...} — records one workflow action as
// a card message in the transcript, then returns the new snapshot.
export async function POST(request) {
  // Vercel BotID: reject automated browser traffic. Owner-token scripts
  // that send Authorization: Bearer skip the browser-only challenge.
  const botBlocked = await rejectBot(request, { allowBearer: true });
  if (botBlocked) return botBlocked;
  try {
    const auth = await context(request, "workflow-write", 40);
    const body = await readJsonLimited(request, 8 * 1024);
    const thread = threadFor(auth, body.thread);
    const card = normalizeOp(body);
    const messages = isDemoMode() ? [] : await getMessages(thread, 0);
    const before = deriveWorkflow(messages);
    if (card.idempotencyKey && before.idempotencyKeys.includes(card.idempotencyKey)) {
      return json(await snapshot(thread, auth, { deduplicated: true }), 200);
    }
    const actor = viewerIdFromAuth(auth) || "owner";
    assertAllowed(card, { role: auth.role, state: before, actor, headSeq: before.headSeq });
    const from = auth.role === "owner" ? "owner" : actor;
    await appendLine({
      threadId: thread,
      from,
      kind: "card",
      text: summarize(card, actor),
      senderName: auth.participant && auth.participant.name,
      card,
    });
    return json(await snapshot(thread, auth), 201);
  } catch (err) {
    return secretError(err);
  }
}
