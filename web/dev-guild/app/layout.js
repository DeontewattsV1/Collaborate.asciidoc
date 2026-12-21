import "./globals.css";
import "./guildos.css";
import "./iphone-pro-max.css";

export const metadata = {
  title: "Dev Guild",
  description: "Text the guild. Every message is written to the signed log.",
  applicationName: "Dev Guild",
  appleWebApp: {
    capable: true,
    title: "Dev Guild",
    statusBarStyle: "black-translucent",
  },
  icons: { icon: "/icons/icon-192.png", apple: [{ url: "/icons/icon-180.png", sizes: "180x180" }] },
  formatDetection: { telephone: false },
  metadataBase: new URL("https://collaborate-asciidoc.fly.dev"),
  openGraph: {
    title: "Dev Guild",
    description: "Text the guild. Every message is written to the signed log.",
    siteName: "Collaborate.asciidoc",
    type: "website",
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
