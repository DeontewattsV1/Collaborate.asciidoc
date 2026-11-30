import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

// WCAG 2.2 AA: normal-size text needs at least 4.5:1 against its background.
// docs/BRAND.md records the outgoing bubble at 3.65:1 before this guard.
const CSS = readFileSync(fileURLToPath(new URL("../app/globals.css", import.meta.url)), "utf8");

function luminance(hex) {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function token(name) {
  const match = CSS.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  assert.ok(match, `--${name} is not defined as a 6-digit hex color`);
  return match[1];
}

function rule(selector) {
  const start = CSS.indexOf(`${selector} {`);
  assert.ok(start >= 0, `${selector} rule is missing`);
  return CSS.slice(start, CSS.indexOf("}", start));
}

test("white text on blue fills meets WCAG AA", () => {
  const fill = token("action-fill");
  assert.ok(contrast("#ffffff", fill) >= 4.5, `--action-fill ${fill} is ${contrast("#ffffff", fill).toFixed(2)}:1`);

  const background = (rule(".bubble.out").match(/background:[^;]*/) || [""])[0];
  const stops = [...background.matchAll(/#[0-9a-fA-F]{6}/g)].map((m) => m[0]);
  if (background.includes("var(--action-fill)")) stops.push(fill);
  assert.ok(stops.length > 0, "outgoing bubble has no color stops");
  for (const stop of stops) {
    assert.ok(contrast("#ffffff", stop) >= 4.5, `outgoing bubble stop ${stop} is ${contrast("#ffffff", stop).toFixed(2)}:1`);
  }

  assert.equal(/background:\s*var\(--outgoing\)/.test(CSS), false, "use --action-fill, not --outgoing, behind white text");
});

test("blue text on the black stage meets WCAG AA", () => {
  const text = token("outgoing");
  assert.ok(contrast(text, "#000000") >= 4.5, `--outgoing ${text} is ${contrast(text, "#000000").toFixed(2)}:1 on black`);
});
