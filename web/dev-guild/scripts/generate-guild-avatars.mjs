// Writes unique SVG portraits for directory contacts and free presets that
// do not already have an uploaded webp avatar. Safe to re-run.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generatedAvatarName, portraitSvg } from "../lib/avatarPortrait.js";
import { FREE_PRESETS } from "../lib/cast.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const avatarDir = path.join(root, "public", "avatars");
const contactsPath = path.join(root, "data", "contacts.json");

const existing = new Set(readdirSync(avatarDir));
const contacts = JSON.parse(readFileSync(contactsPath, "utf8"));
let wrote = 0;
let assigned = 0;

function writePortrait(contact) {
  const file = generatedAvatarName(contact);
  if (!file) return;
  if (!existing.has(file)) {
    writeFileSync(path.join(avatarDir, file), portraitSvg(contact));
    existing.add(file);
    wrote += 1;
  }
}

for (const contact of contacts) {
  if (contact.avatar && existing.has(contact.avatar) && !String(contact.avatar).endsWith(".svg")) continue;
  const file = generatedAvatarName(contact);
  writePortrait(contact);
  if (contact.avatar !== file) {
    contact.avatar = file;
    assigned += 1;
  }
}

for (const preset of FREE_PRESETS) {
  writePortrait({ ...preset, animal: preset.id.includes("llama") || preset.id.includes("ollama") ? "llama" : preset.id.includes("gemma") ? "fox" : "owl" });
}

writeFileSync(contactsPath, `${JSON.stringify(contacts, null, 2)}\n`);
console.log(`wrote ${wrote} svg portraits; assigned ${assigned} contact avatar fields`);
