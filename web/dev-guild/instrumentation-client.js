// Runs in the browser before the app becomes interactive (Next.js 15.3+).
// Attaches Vercel BotID headers to fetch/XHR calls for the protected routes.
// Vercel routes the BotID challenge scripts automatically, so next.config.mjs
// and vercel.json need no BotID wrapper or rewrites.
import { initBotId } from "botid/client/core";
import { BOTID_PROTECTED_ROUTES } from "./lib/botidRoutes.js";

initBotId({ protect: BOTID_PROTECTED_ROUTES });
