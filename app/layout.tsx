import FullscreenLinks from '../components/FullscreenLinks';
import { Consent } from "../components/Consent";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "./tailwind.css";
import "./style.css";
import "./device.css";
import Shell, { Footer } from "../components/Shell";
import { origin, tools, categories } from "../lib/registry";
import { pageMeta, siteName, author, ld, abs } from "../lib/seo";

// Prajwal's handwritten font. It only has lowercase a–z, so it is used for
// small lowercase notes (see .hand in style.css).
const hand = localFont({
  src: "./fonts/MyCustomFont.ttf",
  variable: "--hand-font",
  display: "swap",
  fallback: ["Segoe Print", "Bradley Hand", "cursive"],
});

const count = tools.length.toLocaleString("en-US");
const description = `${count} free, private tools for PDFs, images, local AI, text, calculations and unit conversions. Everything runs in your browser. No uploads, no sign-up.`;
const base = pageMeta({
  title: "UTLIO — Free private online tools for PDF, images & more",
  socialTitle: "UTLIO — Your everyday toolkit",
  description,
  path: "/",
  image: "/og/home.jpg",
});

export const metadata: Metadata = {
  ...base,
  metadataBase: new URL(origin),
  title: { default: base.title as string, template: "%s | UTLIO" },
  applicationName: siteName,
  authors: [author],
  creator: author.name,
  publisher: author.name,
  category: "productivity",
  keywords: [
    "online tools",
    "free online tools",
    "private PDF tools",
    "merge PDF",
    "split PDF",
    "PDF to Word",
    "remove background",
    "image resizer",
    "unit converter",
    "JSON formatter",
    "browser tools no upload",
    "offline tools",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icon-192.png", sizes: "192x192" }],
  },
  appleWebApp: { capable: true, title: siteName, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf9f6" },
    { media: "(prefers-color-scheme: dark)", color: "#17171d" },
  ],
  colorScheme: "light dark",
};

const siteLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": abs("/#website"),
      url: abs("/"),
      name: siteName,
      alternateName: "UTLIO Tools",
      description,
      inLanguage: "en",
      publisher: { "@id": abs("/#creator") },
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: abs("/directory/?q={search_term_string}") },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "Person",
      "@id": abs("/#creator"),
      name: author.name,
      url: abs("/about/"),
      sameAs: [
        "https://fontstudio-website.vercel.app/",
        "https://postcraft-plum.vercel.app/",
        "https://crawlora-website.vercel.app/",
      ],
    },
    {
      "@type": "WebApplication",
      "@id": abs("/#app"),
      name: siteName,
      url: abs("/"),
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (web browser)",
      browserRequirements: "Requires JavaScript and a modern browser",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      featureList: categories.slice(0, 20).map((c) => c.name),
      image: abs("/og/home.jpg"),
      creator: { "@id": abs("/#creator") },
    },
  ],
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={hand.variable} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var p=JSON.parse(localStorage.getItem('utlio:device')||'{}')||{},t=p.theme||localStorage.getItem('utlio:theme')||'system';document.documentElement.dataset.theme=t==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t;document.documentElement.dataset.motion=p.motion||'system'}catch{}",
          }}
        />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(siteLd) }} />
      </head>
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <FullscreenLinks/><Shell />
        <main id="main">{children}</main>
        <Footer />
        <Consent />
      </body>
    </html>
  );
}
