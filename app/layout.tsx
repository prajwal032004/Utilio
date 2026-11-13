import { Consent } from "../components/Consent";
import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "./tailwind.css";
import "./style.css";
import Shell, { Footer } from "../components/Shell";
import { origin } from "../lib/registry";
export const metadata: Metadata = {
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION },
  metadataBase: new URL(origin),
  title: { default: "UTLIO — Your everyday toolkit", template: "%s | UTLIO" },
  description:
    "Private browser-based tools for PDFs, images, text, calculations and conversions.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.getItem('utlio:theme')||'light'}catch{}",
          }}
        />
      </head>
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <Shell />
        <main id="main">{children}</main>
        <Footer />
        <Consent />
      </body>
    </html>
  );
}
