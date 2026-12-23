// Deterministic circular mascot portraits for contacts that do not already
// have an uploaded character sheet avatar. Same dark-glow style, unique
// silhouette, palette, and accessory per id.

const ANIMALS = ["fox", "owl", "cat", "wolf", "sparrow", "otter", "llama", "hedgehog", "bunny", "turtle", "hawk", "unicorn", "crab", "whale", "penguin", "deer", "bee", "duck", "snail", "raven"];

function hash32(text) {
  let h = 2166136261;
  const s = String(text || "");
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hueOf(id, color) {
  const hex = String(color || "").replace("#", "");
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    if (d === 0) return hash32(id) % 360;
    let h = 0;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return Math.round((h * 60 + 360) % 360);
  }
  return hash32(id) % 360;
}

function animalOf(id, animal) {
  const named = String(animal || "").toLowerCase().trim();
  if (ANIMALS.includes(named)) return named;
  return ANIMALS[hash32(id) % ANIMALS.length];
}

function ears(animal, fill, accent) {
  switch (animal) {
    case "owl":
    case "hawk":
      return `<path d="M78 92 L92 48 L112 86 Z" fill="${fill}"/><path d="M178 92 L164 48 L144 86 Z" fill="${fill}"/>`;
    case "cat":
    case "fox":
    case "wolf":
      return `<path d="M74 100 L86 42 L118 88 Z" fill="${fill}"/><path d="M182 100 L170 42 L138 88 Z" fill="${fill}"/><path d="M86 86 L94 58 L108 86 Z" fill="${accent}"/><path d="M170 86 L162 58 L148 86 Z" fill="${accent}"/>`;
    case "bunny":
    case "llama":
      return `<ellipse cx="96" cy="58" rx="14" ry="36" fill="${fill}"/><ellipse cx="160" cy="58" rx="14" ry="36" fill="${fill}"/><ellipse cx="96" cy="60" rx="7" ry="24" fill="${accent}"/><ellipse cx="160" cy="60" rx="7" ry="24" fill="${accent}"/>`;
    case "otter":
    case "hedgehog":
    case "penguin":
      return `<circle cx="86" cy="86" r="16" fill="${fill}"/><circle cx="170" cy="86" r="16" fill="${fill}"/>`;
    case "whale":
    case "duck":
      return `<ellipse cx="128" cy="78" rx="54" ry="18" fill="${accent}" opacity="0.85"/>`;
    case "crab":
      return `<path d="M70 110 Q48 78 78 70" fill="none" stroke="${fill}" stroke-width="10" stroke-linecap="round"/><path d="M186 110 Q208 78 178 70" fill="none" stroke="${fill}" stroke-width="10" stroke-linecap="round"/>`;
    case "deer":
    case "unicorn":
      return `<path d="M92 78 L78 28 L108 70" fill="none" stroke="${accent}" stroke-width="8" stroke-linecap="round"/><path d="M164 78 L178 28 L148 70" fill="none" stroke="${accent}" stroke-width="8" stroke-linecap="round"/>`;
    case "bee":
      return `<ellipse cx="78" cy="118" rx="28" ry="16" fill="${accent}" opacity="0.7"/><ellipse cx="178" cy="118" rx="28" ry="16" fill="${accent}" opacity="0.7"/>`;
    case "snail":
      return `<circle cx="168" cy="150" r="28" fill="${accent}"/><circle cx="168" cy="150" r="16" fill="${fill}"/>`;
    case "raven":
    case "sparrow":
      return `<path d="M70 120 Q40 100 78 86" fill="${fill}"/><path d="M186 120 Q216 100 178 86" fill="${fill}"/>`;
    case "turtle":
      return `<ellipse cx="128" cy="168" rx="62" ry="28" fill="${accent}"/>`;
    default:
      return `<circle cx="88" cy="84" r="14" fill="${fill}"/><circle cx="168" cy="84" r="14" fill="${fill}"/>`;
  }
}

function accessory(kind, accent, glow) {
  switch (kind % 6) {
    case 0:
      return `<rect x="86" y="108" width="28" height="16" rx="6" fill="none" stroke="${glow}" stroke-width="3"/><rect x="142" y="108" width="28" height="16" rx="6" fill="none" stroke="${glow}" stroke-width="3"/><path d="M114 116 H142" stroke="${glow}" stroke-width="3"/>`;
    case 1:
      return `<circle cx="168" cy="168" r="16" fill="${accent}"/><path d="M168 158 v12 l8 6" fill="none" stroke="#0b0b10" stroke-width="3" stroke-linecap="round"/>`;
    case 2:
      return `<path d="M108 168 h40 l-6 18 h-28 z" fill="${accent}"/>`;
    case 3:
      return `<rect x="150" y="150" width="28" height="22" rx="4" fill="${accent}"/><path d="M156 156 h16 M156 163 h12" stroke="#0b0b10" stroke-width="2"/>`;
    case 4:
      return `<circle cx="128" cy="54" r="8" fill="${glow}"/><path d="M128 62 v16" stroke="${glow}" stroke-width="3"/>`;
    default:
      return `<path d="M96 176 q32 18 64 0" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round"/>`;
  }
}

export function portraitSpec(contact = {}) {
  const id = String(contact.id || "contact");
  const h = hash32(id);
  const animal = animalOf(id, contact.animal);
  const hue = hueOf(id, contact.color);
  return {
    id,
    animal,
    hue,
    accentHue: (hue + 38 + (h % 40)) % 360,
    accessory: h % 6,
    initials: String(contact.name || id).replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "AI",
  };
}

export function portraitSvg(contact = {}) {
  const spec = portraitSpec(contact);
  const fill = `hsl(${spec.hue} 72% 58%)`;
  const deep = `hsl(${spec.hue} 55% 22%)`;
  const accent = `hsl(${spec.accentHue} 80% 62%)`;
  const glow = `hsl(${spec.hue} 90% 72%)`;
  const face = `hsl(${spec.hue} 40% 92%)`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-label="${spec.id}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="70%">
      <stop offset="0%" stop-color="${glow}" stop-opacity="0.55"/>
      <stop offset="55%" stop-color="${deep}"/>
      <stop offset="100%" stop-color="#07070c"/>
    </radialGradient>
    <clipPath id="round"><circle cx="128" cy="128" r="128"/></clipPath>
  </defs>
  <g clip-path="url(#round)">
    <rect width="256" height="256" fill="url(#bg)"/>
    <circle cx="128" cy="128" r="118" fill="none" stroke="${glow}" stroke-opacity="0.35" stroke-width="6"/>
    ${ears(spec.animal, fill, accent)}
    <ellipse cx="128" cy="138" rx="62" ry="58" fill="${fill}"/>
    <ellipse cx="128" cy="150" rx="40" ry="32" fill="${face}"/>
    <circle cx="108" cy="128" r="8" fill="#12121a"/>
    <circle cx="148" cy="128" r="8" fill="#12121a"/>
    <circle cx="110" cy="126" r="2.5" fill="#fff"/>
    <circle cx="150" cy="126" r="2.5" fill="#fff"/>
    <ellipse cx="128" cy="146" rx="8" ry="5" fill="${deep}"/>
    ${accessory(spec.accessory, accent, glow)}
    <text x="128" y="232" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="18" font-weight="700" fill="${glow}">${spec.initials}</text>
  </g>
</svg>`;
}

export function generatedAvatarName(contact = {}) {
  const id = String(contact.id || "").trim();
  return id ? `${id}.svg` : "";
}
