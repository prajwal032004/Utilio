import type { MetadataRoute } from "next";
import { origin, categories, tools } from "../lib/registry";
export const dynamic = "force-static";

const featured = new Set([
  "pdf-workspace",
  "image-studio",
  "merge-pdf",
  "split-pdf",
  "remove-background",
  "resize-image",
  "json-formatter",
  "word-counter",
]);

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const entry = (
    path: string,
    priority: number,
    changeFrequency: "daily" | "weekly" | "monthly" | "yearly",
    image?: string,
  ) => ({
    url: origin + "/" + path,
    lastModified,
    changeFrequency,
    priority,
    ...(image ? { images: [origin + image] } : {}),
  });
  return [
    entry("", 1, "weekly", "/og/home.jpg"),
    entry("directory/", 0.9, "weekly", "/og/directory.jpg"),
    ...["about", "privacy", "terms", "cookies", "contact"].map((p) =>
      entry(p + "/", 0.3, "yearly", "/og/pages/" + p + ".jpg"),
    ),
    ...categories.map((c) =>
      entry("categories/" + c.slug + "/", c.slug === "pdf" || c.slug === "image" ? 0.9 : 0.7, "monthly", "/og/categories/" + c.slug + ".jpg"),
    ),
    ...tools.map((t) =>
      entry(
        "tools/" + t.slug + "/",
        featured.has(t.slug) ? 0.9 : t.category === "pdf" || t.category === "image" ? 0.8 : 0.6,
        "monthly",
        "/og/tools/" + t.slug + ".jpg",
      ),
    ),
  ];
}
