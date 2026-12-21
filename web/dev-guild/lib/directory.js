import directoryEntries from "../data/contacts.json" with { type: "json" };
import { houseFor, joinFor } from "./directoryAccess.js";
import { personaFields } from "./persona.js";

export function directoryCharacters(env) {
  const source = env || {};
  const hasFreeModel = Boolean(
    source.GOOGLE_GENERATIVE_AI_API_KEY || source.GROQ_API_KEY || source.OPENROUTER_API_KEY,
  );
  return directoryEntries.map((entry) => {
    const persona = personaFields(entry);
    return {
    id: entry.id,
    name: entry.name,
    kind: "directory",
    section: entry.section,
    house: houseFor(entry.section),
    color: entry.color || "#5E5CE6",
    avatar: entry.avatar || `${entry.id}.webp`,
    animal: persona.animal,
    emoji: entry.emoji || "🦊",
    look: persona.look,
    voice: persona.voice,
    quirk: persona.quirk,
    catchphrase: persona.catchphrase,
    role: persona.role,
    traits: persona.traits,
    motif: persona.motif,
    talks: persona.talks,
    expertise: persona.expertise,
    persona: entry.persona,
    join: joinFor(entry),
    requiredEnvKey: entry.requiredEnvKey || "GOOGLE_GENERATIVE_AI_API_KEY",
    freeTier: Boolean(entry.freeTier),
    isPersona: true,
    lifeline: entry.lifeline || "dev-tools-lifeline",
    online: hasFreeModel,
    statusLabel: hasFreeModel ? "active" : "needs key",
    note: hasFreeModel
      ? "Free Gemini persona (not the official product)"
      : "Needs GOOGLE_GENERATIVE_AI_API_KEY",
    needsKey: !hasFreeModel,
    envVar: hasFreeModel ? "" : (entry.requiredEnvKey || "GOOGLE_GENERATIVE_AI_API_KEY"),
    hasKey: false,
    enable: `Voiced as a Free Gemini persona (${entry.requiredEnvKey || "GOOGLE_GENERATIVE_AI_API_KEY"} optional for real external use).`,
  };
  });
}
