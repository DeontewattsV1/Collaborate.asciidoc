import "./globals.css";
import "./guildos.css";
import "./iphone-pro-max.css";
import {
  APP_TITLE_DEFAULT,
  APP_TITLE_TEMPLATE,
  CANONICAL_URL,
  COMPANY,
  DESCRIPTION,
  METADATA_BASE_URL,
  OPENGRAPH_DESCRIPTION,
  PRODUCT_DOMAIN,
  PRODUCT_NAME,
  SHORT_LABEL,
} from "../lib/brand.js";

export const metadata = {
  title: {
    default: APP_TITLE_DEFAULT,
    template: APP_TITLE_TEMPLATE,
  },
  description: DESCRIPTION,
  applicationName: PRODUCT_NAME,
  authors: [{ name: COMPANY, url: CANONICAL_URL }],
  creator: COMPANY,
  publisher: COMPANY,
  alternates: {
    canonical: CANONICAL_URL,
  },
  appleWebApp: {
    capable: true,
    title: SHORT_LABEL,
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/icons/icon-180.png", sizes: "180x180", type: "image/png" }],
  },
  formatDetection: { telephone: false },
  metadataBase: new URL(METADATA_BASE_URL),
  openGraph: {
    title: `${PRODUCT_NAME} (${PRODUCT_DOMAIN})`,
    description: OPENGRAPH_DESCRIPTION,
    url: CANONICAL_URL,
    siteName: PRODUCT_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${PRODUCT_NAME} (${PRODUCT_DOMAIN})`,
    description: OPENGRAPH_DESCRIPTION,
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
  colorScheme: "dark light",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
