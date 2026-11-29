import assert from "node:assert/strict";
import test from "node:test";
import {
  ensureSessionIdentity,
  hashCredential,
  sessionIdentityCredential,
  revokeIdentity,
  GUILD_WEB_ROOM_ID,
  OWNER_IDENTITY_ID,
} from "./authz.js";
import { linkGuildSessionIdentity } from "./sessionIdentity.js";

const PASSPHRASE = "short"; // shorter than identityFor's 20-char minimum

function normalize(sql) {
  return String(sql).replace(/\s+/g, " ").trim().toLowerCase();
}

function fakeDb() {
  const identities = new Map();
  const rooms = new Set();
  const memberships = new Map();
  const memKey = (room, id) => `${room}\0${id}`;
  let began = 0;

  async function query(sql, params = []) {
    const s = normalize(sql);
    if (s === "begin") {
      began += 1;
      return { rows: [], rowCount: 0 };
    }
    if (s === "commit" || s === "rollback") return { rows: [], rowCount: 0 };

    if (s.startsWith("select id, credential_hash, revoked_at from guild_identities where id =")) {
      const row = identities.get(params[0]);
      return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
    }
    if (s.startsWith("insert into guild_identities")) {
      const [id, display_name, credential_hash] = params;
      if (identities.has(id)) throw new Error("duplicate identity");
      if ([...identities.values()].some((r) => r.credential_hash === credential_hash)) {
        throw new Error("duplicate credential_hash");
      }
      identities.set(id, { id, display_name, credential_hash, revoked_at: null });
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith("update guild_identities set display_name = $2, credential_hash = $3")) {
      const [id, display_name, credential_hash] = params;
      const row = identities.get(id);
      if (!row || row.revoked_at) return { rows: [], rowCount: 0 };
      row.display_name = display_name;
      row.credential_hash = credential_hash;
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith("update guild_identities set display_name = $2 where id = $1")) {
      const [id, display_name] = params;
      const row = identities.get(id);
      if (!row || row.revoked_at) return { rows: [], rowCount: 0 };
      row.display_name = display_name;
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith("update guild_identities set revoked_at")) {
      const row = identities.get(params[0]);
      if (!row) return { rows: [], rowCount: 0 };
      row.revoked_at = row.revoked_at || new Date();
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith("insert into guild_rooms")) {
      rooms.add(params[0]);
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith("select role, revoked_at from guild_room_memberships")) {
      const row = memberships.get(memKey(params[0], params[1]));
      return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
    }
    if (s.startsWith("insert into guild_room_memberships")) {
      const [room_id, identity_id, role, granted_by] = params;
      const key = memKey(room_id, identity_id);
      memberships.set(key, { room_id, identity_id, role, granted_by, revoked_at: null });
      return { rows: [], rowCount: 1 };
    }
    throw new Error(`unexpected query: ${s}`);
  }

  return { query, identities, rooms, memberships, memKey, began: () => began };
}

test("session credential is deterministic, hashed at rest, and long enough", () => {
  const a = sessionIdentityCredential(PASSPHRASE, "owner");
  const b = sessionIdentityCredential(PASSPHRASE, "owner");
  const other = sessionIdentityCredential(PASSPHRASE, "guest");
  assert.equal(a, b);
  assert.notEqual(a, other);
  assert.notEqual(a, PASSPHRASE);
  assert.ok(a.length >= 43);
  assert.notEqual(hashCredential(a), a);
  assert.equal(hashCredential(a).length, 64);
  assert.throws(() => sessionIdentityCredential("", "owner"));
  assert.throws(() => sessionIdentityCredential(PASSPHRASE, "bad id"));
});

test("ensureSessionIdentity provisions owner membership and is idempotent", async () => {
  const db = fakeDb();
  const first = await ensureSessionIdentity(db, {
    id: OWNER_IDENTITY_ID,
    displayName: "Deonte",
    ownerToken: PASSPHRASE,
    role: "owner",
  });
  assert.deepEqual(first, { id: "owner", role: "owner", roomId: GUILD_WEB_ROOM_ID, created: true });
  assert.ok(db.rooms.has("guild"));
  const row = db.identities.get("owner");
  assert.equal(row.display_name, "Deonte");
  assert.equal(row.credential_hash, hashCredential(sessionIdentityCredential(PASSPHRASE, "owner")));
  assert.notEqual(row.credential_hash, PASSPHRASE);

  const second = await ensureSessionIdentity(db, {
    id: OWNER_IDENTITY_ID,
    displayName: "Deonte Watts",
    ownerToken: PASSPHRASE,
    role: "owner",
  });
  assert.equal(second.created, false);
  assert.equal(second.role, "owner");
  assert.equal(db.identities.size, 1);
  assert.equal(db.memberships.size, 1);
  assert.equal(db.identities.get("owner").display_name, "Deonte Watts");
});

test("invite-join creates a member and does not downgrade a live owner", async () => {
  const db = fakeDb();
  await ensureSessionIdentity(db, { id: "owner", displayName: "Owner", ownerToken: PASSPHRASE, role: "owner" });
  const guest = await ensureSessionIdentity(db, {
    id: "ada",
    displayName: "Ada",
    ownerToken: PASSPHRASE,
    role: "member",
  });
  assert.deepEqual(guest, { id: "ada", role: "member", roomId: "guild", created: true });
  assert.equal(db.memberships.get(db.memKey("guild", "ada")).role, "member");

  const kept = await ensureSessionIdentity(db, {
    id: "owner",
    displayName: "Owner",
    ownerToken: PASSPHRASE,
    role: "member",
  });
  assert.equal(kept.role, "owner");
  assert.equal(db.memberships.get(db.memKey("guild", "owner")).role, "owner");
});

test("re-join restores revoked membership but not a revoked identity", async () => {
  const db = fakeDb();
  await ensureSessionIdentity(db, { id: "ada", displayName: "Ada", ownerToken: PASSPHRASE, role: "member" });
  db.memberships.get(db.memKey("guild", "ada")).revoked_at = new Date();
  const restored = await ensureSessionIdentity(db, {
    id: "ada",
    displayName: "Ada",
    ownerToken: PASSPHRASE,
    role: "member",
  });
  assert.equal(restored.role, "member");
  assert.equal(db.memberships.get(db.memKey("guild", "ada")).revoked_at, null);

  await revokeIdentity(db, "ada");
  await assert.rejects(
    () => ensureSessionIdentity(db, { id: "ada", displayName: "Ada", ownerToken: PASSPHRASE, role: "member" }),
    (err) => err.status === 401,
  );
});

test("linkGuildSessionIdentity is a no-op unless GUILD_STORE=postgres and not demo", async () => {
  let queries = 0;
  const db = { query: async () => { queries += 1; return { rows: [], rowCount: 0 }; } };

  assert.equal(await linkGuildSessionIdentity({
    id: "owner", displayName: "O", ownerToken: PASSPHRASE, role: "owner",
    env: { GUILD_STORE: "memory", DATABASE_URL: "postgres://unused" }, db,
  }), null);
  assert.equal(await linkGuildSessionIdentity({
    id: "owner", displayName: "O", ownerToken: PASSPHRASE, role: "owner",
    env: {}, db,
  }), null);
  assert.equal(await linkGuildSessionIdentity({
    id: "owner", displayName: "O", ownerToken: PASSPHRASE, role: "owner",
    env: { GUILD_DEMO: "1", GUILD_STORE: "postgres", DATABASE_URL: "postgres://unused" }, db,
  }), null);
  assert.equal(queries, 0, "db is not touched when the link is a no-op");

  const real = fakeDb();
  const linked = await linkGuildSessionIdentity({
    id: "owner",
    displayName: "O",
    ownerToken: PASSPHRASE,
    role: "owner",
    env: { GUILD_DEMO: "", GUILD_STORE: "postgres", DATABASE_URL: "postgres://unused" },
    db: real,
  });
  assert.equal(linked.id, "owner");
  assert.equal(linked.role, "owner");
  assert.equal(linked.created, true);
});
