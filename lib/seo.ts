import type { Metadata } from "next";
import { origin } from "./registry";

export const siteName = "UTLIO";
export const author = { name: "Prajwal", url: origin };

/** Absolute URL for a site path. */
export const abs = (path: string) => origin + (path.startsWith("/") ? path : "/" + path);

/** JSON for a <script type="application/ld+json">, safe to inline. */
export const ld = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

/**
 * Full page metadata: canonical, Open Graph and Twitter card.
 * Next.js replaces (not merges) openGraph/twitter objects from the layout,
 * so every page passes the complete set through here.
 */
export function pageMeta({
  title,
  socialTitle,
  description,
  path,
  image,
  imageAlt,
  keywords,
  type = "website",
}: {
  title: string;
  socialTitle?: string;
  description: string;
  path: string;
  image: string;
  imageAlt?: string;
  keywords?: string[];
  type?: "website" | "article";
}): Metadata {
  const ogTitle = socialTitle ?? `${title} | ${siteName}`;
  const images = [
    { url: image, width: 1200, height: 630, alt: imageAlt ?? ogTitle, type: "image/jpeg" },
  ];
  return {
    title,
    description,
    keywords,
    alternates: { canonical: path },
    openGraph: {
      type,
      siteName,
      locale: "en_US",
      url: path,
      title: ogTitle,
      description,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      images,
    },
  };
}

export const breadcrumbs = (items: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item: abs(path),
  })),
});
