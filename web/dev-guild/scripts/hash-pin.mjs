// Prints GUILD_PIN_HASH for a six-digit PIN read from stdin (never as an
// argument, so it stays out of shell history and process lists).
//   GUILD_OWNER_TOKEN=... node scripts/hash-pin.mjs < pin.txt
import { readFileSync } from "node:fs";
import { hashPin } from "../lib/pinAuth.js";

const pin = readFileSync(0, "utf8").trim();
const token = String(process.env.GUILD_OWNER_TOKEN || "").trim();
process.stdout.write(`GUILD_PIN_HASH=${hashPin(pin, token)}\n`);
