import assert from "node:assert/strict";
import test from "node:test";
import { DELETE, GET, PATCH, POST, PUT } from "../app/api/[...notfound]/route.js";

async function assertNotFound(handler) {
  const res = await handler();
  assert.equal(res.status, 404);
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await res.json(), { error: "not found" });
}

test("unknown API paths return JSON 404 with no-store", async () => {
  for (const handler of [GET, POST, PUT, PATCH, DELETE]) {
    await assertNotFound(handler);
  }
});
