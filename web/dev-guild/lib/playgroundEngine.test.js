import assert from "node:assert/strict";
import test from "node:test";
import { PLAYGROUND_SCENARIOS, evaluatePlayground, playgroundStateAt } from "./playgroundEngine.js";

test("all three playground scenarios (11 steps) evaluate cleanly", () => {
  const totalSteps = PLAYGROUND_SCENARIOS.reduce((n, s) => n + s.steps.length, 0);
  assert.equal(PLAYGROUND_SCENARIOS.length, 3);
  assert.equal(totalSteps, 11);

  const collide = PLAYGROUND_SCENARIOS[0];
  assert.equal(evaluatePlayground(playgroundStateAt(collide, 0)).outcome, "PASS");
  assert.equal(evaluatePlayground(playgroundStateAt(collide, 1)).outcome, "BLOCKED");
  assert.equal(evaluatePlayground(playgroundStateAt(collide, 2)).outcome, "PASS");

  const handoff = PLAYGROUND_SCENARIOS[1];
  assert.equal(evaluatePlayground(playgroundStateAt(handoff, 0)).outcome, "BLOCKED");
  assert.equal(evaluatePlayground(playgroundStateAt(handoff, 1)).outcome, "PASS");
  assert.equal(evaluatePlayground(playgroundStateAt(handoff, 2)).outcome, "PASS");

  const review = PLAYGROUND_SCENARIOS[2];
  assert.equal(evaluatePlayground(playgroundStateAt(review, 0)).outcome, "BLOCKED");
  assert.equal(evaluatePlayground(playgroundStateAt(review, 1)).outcome, "BLOCKED");
  assert.equal(evaluatePlayground(playgroundStateAt(review, 2)).outcome, "PASS");
  assert.equal(evaluatePlayground(playgroundStateAt(review, 3)).outcome, "BLOCKED");
  assert.equal(evaluatePlayground(playgroundStateAt(review, 4)).outcome, "PASS");
});

test("playground detects hierarchical parent/child overlap using shared workflow rules", () => {
  const dirVsFile = evaluatePlayground({
    target: 2,
    prs: [
      { number: 1, title: "Refactor auth", agent: "claude", opened: 1, state: "open", head: "aaa", files: ["src/auth"], claims: [] },
      { number: 2, title: "Session fix", agent: "codex", opened: 2, state: "open", head: "bbb", files: ["src/auth/session.ts"], claims: [] },
    ],
  });
  assert.equal(dirVsFile.outcome, "BLOCKED");
  assert.deepEqual(dirVsFile.conflicts[0].paths, ["src/auth/session.ts"]);

  const fileVsDir = evaluatePlayground({
    target: 2,
    prs: [
      { number: 1, title: "Session fix", agent: "claude", opened: 1, state: "open", head: "aaa", files: ["src/auth/session.ts"], claims: [] },
      { number: 2, title: "Refactor auth", agent: "codex", opened: 2, state: "open", head: "bbb", files: ["src/auth"], claims: [] },
    ],
  });
  assert.equal(fileVsDir.outcome, "BLOCKED");
});
