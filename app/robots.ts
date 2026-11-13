import { origin } from "../lib/registry";
export const dynamic = "force-static";
export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/collection/" },
    sitemap: origin + "/sitemap.xml",
  };
}
