import catalogData from "../data/integrations.json" with { type: "json" };

export const INTEGRATIONS_COOKIE_NAME = "guild_integrations";
export const MAX_CONNECTED_INTEGRATIONS = 100;
export const VERIFICATION_NOTICE = "Selections are saved as bookmarks only — live provider OAuth and authorization are not verified yet.";

export const INTEGRATION_CATEGORIES = [
  "Code & DevOps",
  "AI & LLMs",
  "Cloud & Infra",
  "Databases & Data",
  "Communication",
  "Docs & Knowledge",
  "Project Tracking",
  "Payments & Finance",
  "Auth & Security",
  "Analytics & Monitoring",
  "Automation",
  "Design & Media",
  "CRM & Marketing",
  "Commerce",
  "Productivity",
  "Web3 & Research",
];

const byIdMap = new Map(catalogData.map((item) => [item.id, item]));
const categorySet = new Set(INTEGRATION_CATEGORIES);

export function getIntegrationsCatalog() {
  return catalogData;
}

export function getIntegrationById(id) {
  return byIdMap.get(String(id || "").trim().toLowerCase()) || null;
}

export function isValidCategory(category) {
  return categorySet.has(category);
}

export function getCategoryCounts(items = catalogData) {
  const counts = {};
  for (const cat of INTEGRATION_CATEGORIES) counts[cat] = 0;
  for (const item of items) {
    if (counts[item.category] !== undefined) counts[item.category] += 1;
  }
  return INTEGRATION_CATEGORIES.map((name) => ({ name, count: counts[name] || 0 }));
}

export function parseConnectedCookie(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(Buffer.from(String(raw), "base64url").toString("utf8"));
    if (!Array.isArray(parsed)) return [];
    const out = [];
    const seen = new Set();
    for (const id of parsed) {
      const clean = String(id || "").trim().toLowerCase();
      if (clean && byIdMap.has(clean) && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
        if (out.length >= MAX_CONNECTED_INTEGRATIONS) break;
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function serializeConnectedCookie(ids) {
  const clean = [];
  const seen = new Set();
  for (const id of ids || []) {
    const slug = String(id || "").trim().toLowerCase();
    if (slug && byIdMap.has(slug) && !seen.has(slug)) {
      seen.add(slug);
      clean.push(slug);
      if (clean.length >= MAX_CONNECTED_INTEGRATIONS) break;
    }
  }
  return Buffer.from(JSON.stringify(clean), "utf8").toString("base64url");
}

export function queryIntegrations({
  q = "",
  category = "All",
  filter = "most-useful",
  connectedIds = [],
  page = 1,
  limit = 48,
} = {}) {
  const connectedSet = new Set(connectedIds);
  const query = String(q || "").trim().toLowerCase();
  const cat = String(category || "All").trim();
  const mode = ["most-useful", "all", "connected"].includes(filter) ? filter : "most-useful";
  const pageNum = Math.max(1, Number.parseInt(String(page || 1), 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(String(limit || 48), 10) || 48));

  // Filter by mode and search first to compute accurate category counts for current filter/query
  const modeAndSearch = catalogData.filter((item) => {
    if (mode === "most-useful" && item.tier !== "most-useful") return false;
    if (mode === "connected" && !connectedSet.has(item.id)) return false;
    if (!query) return true;
    return (
      item.name.toLowerCase().includes(query) ||
      item.id.includes(query) ||
      item.category.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query) ||
      item.authType.toLowerCase().includes(query) ||
      (Array.isArray(item.capabilities) && item.capabilities.some((c) => c.toLowerCase().includes(query)))
    );
  });

  const filtered = cat && cat !== "All"
    ? modeAndSearch.filter((item) => item.category === cat)
    : modeAndSearch;

  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(pageNum, totalPages);
  const start = (safePage - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize).map((item) => {
    const saved = connectedSet.has(item.id);
    return {
      ...item,
      connected: saved,
      verified: false,
      connectionState: saved ? "saved_unverified" : "not_connected",
    };
  });

  return {
    totalCatalog: catalogData.length,
    mostUsefulCount: catalogData.filter((x) => x.tier === "most-useful").length,
    connectedCount: connectedSet.size,
    savedCount: connectedSet.size,
    verifiedCount: 0,
    verificationNotice: VERIFICATION_NOTICE,
    connectedIds: Array.from(connectedSet),
    filter: mode,
    category: cat || "All",
    query,
    page: safePage,
    limit: pageSize,
    totalFiltered,
    totalPages,
    categories: getCategoryCounts(modeAndSearch),
    allCategories: getCategoryCounts(catalogData),
    items,
  };
}
