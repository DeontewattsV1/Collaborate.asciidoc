export const PRODUCT_NAME = "Ping-Pong";
export const SHORT_LABEL = "Ping-Pong";
export const PRODUCT_DOMAIN = "ping-pong.pro";
export const COMPANY = "GoodShyt Group Inc.";
export const CANONICAL_URL = "https://ping-pong.pro/";
export const METADATA_BASE_URL = "https://ping-pong.pro";
export const TAGLINE = "Keep the rally going.";
export const DESCRIPTION =
  "One shared workspace for people and AI agents to claim files, hand off work, and review changes.";
export const SHORT_DESCRIPTION =
  "Shared rooms, live apps, and a dev community that answers.";
export const OPENGRAPH_DESCRIPTION =
  `${DESCRIPTION} Built by ${COMPANY}`;
export const APP_TITLE_DEFAULT = `${PRODUCT_NAME} (${PRODUCT_DOMAIN}) — ${TAGLINE}`;
export const APP_TITLE_TEMPLATE = `%s · ${PRODUCT_NAME}`;
export const DEMO_GROUP_TITLE = `${PRODUCT_NAME} Demo`;
export const DEMO_GREETING =
  `Public live demo — say hi in ${PRODUCT_NAME} or explore ${"Dev Guild"}!`;
export const COMMUNITY_NAME = "Dev Guild";
export const SUPPORT_EMAIL = "support@ping-pong.pro";
export const LEGAL_LINE = `© 2026 ${COMPANY} · ${PRODUCT_DOMAIN}`;
export const INFRA_ALIAS_HOST = "collaborate-asciidoc.fly.dev";
export const REPO_SLUG = "DeontewattsV1/Collaborate.asciidoc";
export const REPO_URL = `https://github.com/${REPO_SLUG}`;
export const PAGES_CANONICAL_URL =
  "https://deontewattsv1.github.io/Collaborate.asciidoc/";
export const PAGES_PLAYGROUND_CANONICAL_URL =
  "https://deontewattsv1.github.io/Collaborate.asciidoc/playground.html";
export const SUPPORT_URL = `${REPO_URL}/issues`;
export const OTP_EXPIRY_MINUTES = 10;

export function formatVerificationEmail(
  code,
  expiryMinutes = OTP_EXPIRY_MINUTES,
) {
  const safeCode = String(code ?? "").trim();
  const mins = Number(expiryMinutes) || OTP_EXPIRY_MINUTES;
  return {
    subject: `Your ${PRODUCT_NAME} sign-in code`,
    text: [
      `Enter ${safeCode} to finish signing in to ${PRODUCT_NAME}.`,
      `It expires in ${mins} minutes. Didn't ask for this? Ignore this email and nothing changes.`,
      "",
      `${PRODUCT_NAME} is a product of ${COMPANY} · ${CANONICAL_URL}`,
    ].join("\n"),
  };
}

export function formatVerificationSms(
  code,
  expiryMinutes = OTP_EXPIRY_MINUTES,
) {
  const safeCode = String(code ?? "").trim();
  const mins = Number(expiryMinutes) || OTP_EXPIRY_MINUTES;
  return `${PRODUCT_NAME}: ${safeCode} is your sign-in code. Expires in ${mins} min. ${PRODUCT_DOMAIN}`;
}
