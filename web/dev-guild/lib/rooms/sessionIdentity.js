import { usesPostgres } from "../store.js";
import {
  GUILD_WEB_ROOM_ID,
  ensureSessionIdentity,
} from "./authz.js";

// Link a browser session (owner passphrase login or invite-join) to a hashed
// identity and room membership when the durable store is on. No-op when
// GUILD_STORE is not postgres, and usesPostgres() is already false in demo
// mode, so the public demo never touches identities. The derived credential
// is not returned or logged. Callers pass a pool (roomDb()) only when they
// already intend to use Postgres; this module does not import the Next.js
// room route helpers.
export async function linkGuildSessionIdentity({
  id,
  displayName,
  ownerToken,
  role,
  env = process.env,
  db,
} = {}) {
  if (!usesPostgres(env)) return null;
  if (!db) throw new Error("durable session identity needs a database");
  return ensureSessionIdentity(db, {
    id,
    displayName,
    ownerToken,
    role,
    roomId: GUILD_WEB_ROOM_ID,
  });
}
