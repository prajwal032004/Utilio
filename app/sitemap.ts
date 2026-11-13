import { origin, categories, tools } from "../lib/registry";
export const dynamic = "force-static";
export default function sitemap() {
  return [
    "",
    "directory/",
    "about/",
    "privacy/",
    "terms/",
    "cookies/",
    "contact/",
    ...categories.map((c) => "categories/" + c.slug + "/"),
    ...tools.map((t) => "tools/" + t.slug + "/"),
  ].map((p) => ({ url: origin + "/" + p }));
}
