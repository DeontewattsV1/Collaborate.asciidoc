import { PRODUCT_NAME, SHORT_DESCRIPTION, SHORT_LABEL } from "../lib/brand.js";

export default function manifest() {
  return {
    id: "/",
    name: PRODUCT_NAME,
    short_name: SHORT_LABEL,
    description: SHORT_DESCRIPTION,
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#000000",
    theme_color: "#000000",
    categories: ["productivity", "developer"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
