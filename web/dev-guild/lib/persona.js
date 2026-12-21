// Distinct persona fields for directory contacts. The stored persona sentence
// stays the vendor-neutral disclaimer; these fields are what the contact card
// shows so no two contacts read as the same character.

const SPECIALTIES = [
  "API selection", "quota planning", "schema design", "tool routing", "prompt craft",
  "diff review", "local-first setups", "browser automation", "secret handling", "search quality",
  "eval design", "streaming replies", "migration notes", "failure triage", "cost ceilings",
];

const TRAITS_A = [
  "Precise", "Patient", "Blunt", "Curious", "Calm", "Playful", "Skeptical", "Warm",
  "Methodical", "Bright", "Steady", "Keen",
];

const TRAITS_B = [
  "Practical", "Careful", "Concise", "Inventive", "Loyal", "Dry-humored", "Thorough", "Direct",
  "Grounded", "Restless", "Formal", "Gentle",
];

const MOTIFS = [
  "lantern", "scroll", "gear", "comet", "key", "prism", "badge", "compass",
  "ribbon", "spark", "shield", "quill", "orbit", "beacon", "mask", "coil",
];

const VOICES = [
  "short sentences and one concrete next step",
  "a comparison, then a recommendation",
  "the constraint first, then the change",
  "a question that narrows the task",
  "plain words, no vendor impression",
  "a small example before the rule",
];

const QUIRKS = [
  "names the free-tier limit before suggesting a call",
  "refuses to pretend a key is configured when it is not",
  "keeps examples to one request and one response",
  "says which house the contact belongs to",
  "points at the schema instead of a vague promise",
  "will not claim a tool ran unless the guild recorded it",
];

const LINES = [
  "Show me the contract.",
  "One call, then we look.",
  "Quota first.",
  "Schema, then prose.",
  "I will not invent the log.",
  "Small example, real fields.",
  "That key stays on the server.",
  "Say which tool you mean.",
];

function hash(id) {
  let h = 2166136261;
  const s = String(id || "");
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick(list, n) {
  return list[n % list.length];
}

export function personaFields(entry) {
  const id = String((entry && entry.id) || "contact");
  const name = String((entry && entry.name) || id);
  const section = String((entry && entry.section) || "Directory");
  const h = hash(id);
  const specialty = pick(SPECIALTIES, h);
  let traitA = pick(TRAITS_A, h >>> 3);
  let traitB = pick(TRAITS_B, h >>> 7);
  if (traitA === traitB) traitB = pick(TRAITS_B, (h >>> 7) + 1);
  const motif = pick(MOTIFS, h >>> 11);
  const animal = (entry && entry.animal) || pick(["fox", "owl", "cat", "hare", "crane", "otter"], h >>> 13);
  const voice = pick(VOICES, h >>> 5);
  const quirk = pick(QUIRKS, h >>> 9);
  return {
    animal,
    motif,
    traits: [traitA, traitB],
    role: `${specialty} · ${section}`,
    look: `${traitA} ${animal} mascot for ${name}, dark glow, ${motif} in hand. Not a shared portrait.`,
    voice: `${name} speaks with ${voice}.`,
    quirk: `${name} ${quirk}.`,
    catchphrase: `${pick(LINES, h >>> 15)} — ${name}`,
    expertise: `${name} covers ${specialty.toLowerCase()} in ${section}. ${traitA} and ${traitB}; visual motif is a ${motif}.`,
    talks: `Stays in the ${section} lane and names ${name} when handing work to another contact.`,
  };
}
