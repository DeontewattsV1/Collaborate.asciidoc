import directoryEntries from "../data/contacts.json" with { type: "json" };
import { generatedAvatarName } from "./avatarPortrait.js";
import { contactDetailsFor } from "./contactDetails.js";
import { houseFor, joinFor } from "./directoryAccess.js";

const SECTION_TRAITS = {
  "AI coding agents": ["Precise", "Patch-minded"],
  "AI APIs & model providers": ["Direct", "Model-literate"],
  "Web search/scraping/research APIs": ["Curious", "Source-seeking"],
  "Agent infra & browser automation": ["Operational", "Click-accurate"],
  "Agent frameworks": ["Connective", "Structured"],
  "Memory & knowledge infra": ["Retentive", "Careful"],
  "GitHub/code review/DevSecOps": ["Review-minded", "Exact"],
  "Cloud hosting": ["Steady", "Deploy-aware"],
  "Databases/storage/backend": ["Durable", "Specific"],
  "API dev & testing": ["Contract-first", "Skeptical"],
  "AI observability": ["Watchful", "Metric-minded"],
  "Workflow automation/CI": ["Scheduled", "Dutiful"],
  "Auth & secrets": ["Guarded", "Quiet"],
  "Communications APIs": ["Clear", "Timely"],
  "Blockchain/Web3 APIs": ["Literal", "Ledger-minded"],
  "Scientific research & data APIs": ["Patient", "Cited"],
  "AI media & document APIs": ["Visual", "Practical"],
};

export function directoryCharacters(env) {
  const source = env || {};
  const hasFreeModel = Boolean(
    source.GOOGLE_GENERATIVE_AI_API_KEY || source.GROQ_API_KEY || source.OPENROUTER_API_KEY,
  );
  return directoryEntries.map((entry) => ({
    id: entry.id,
    name: entry.name,
    kind: "directory",
    section: entry.section,
    house: houseFor(entry.section),
    color: entry.color || "#5E5CE6",
    avatar: entry.avatar || "",
    animal: entry.animal || "fox",
    emoji: entry.emoji || "🦊",
    look: `Chibi ${entry.animal || "fox"} mascot representing ${entry.name}.`,
    voice: `In-character persona for ${entry.name} (${entry.section}). Practical, concise, never claims to be the official vendor service.`,
    quirk: `Frames advice around ${entry.name}'s strengths and free-tier boundaries.`,
    catchphrase: `${entry.name} persona reporting in.`,
    role: `${entry.section} · Free Gemini persona`,
    talks: "Collaborates with the guild on tooling, workflows, and integration choices.",
    expertise: entry.persona,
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
  }));
  return directoryEntries.map((entry) => {
    const animal = entry.animal || "fox";
    const traits = SECTION_TRAITS[entry.section] || ["Practical", "Concise"];
    const character = {
      id: entry.id,
      name: entry.name,
      kind: "directory",
      section: entry.section,
      house: houseFor(entry.section),
      color: entry.color || "#5E5CE6",
      avatar: entry.avatar || generatedAvatarName(entry),
      animal,
      emoji: entry.emoji || "🦊",
      look: `A ${animal} guild portrait for ${entry.name}, marked by ${traits[0].toLowerCase()} ${entry.section.toLowerCase()} work.`,
      voice: `${entry.name} speaks as a ${traits[1].toLowerCase()} ${entry.section} specialist. Practical, concise, never claims to be the official vendor service.`,
      quirk: `Names one ${entry.name} constraint before suggesting a next step.`,
      catchphrase: `${entry.name}, in character.`,
      role: `${entry.section} · ${traits.join(" / ")}`,
      talks: `Collaborates with the guild on ${entry.section.toLowerCase()} choices and keeps vendor claims labelled.`,
      expertise: entry.persona,
      persona: entry.persona,
      join: joinFor(entry),
      card: { house: houseFor(entry.section), title: entry.name, creature: animal, item: entry.section, traits },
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
    character.details = contactDetailsFor(character);
    return character;
  });
}
