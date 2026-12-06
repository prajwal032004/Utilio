import { AdSlot } from "../../components/Consent";
import DirectoryBrowser from "../../components/DirectoryBrowser";
import { tools, categories } from "../../lib/registry";
import { pageMeta } from "../../lib/seo";
export const metadata = pageMeta({
  title: "All " + tools.length.toLocaleString("en-US") + " tools and categories",
  description:
    "Browse every UTLIO tool by category or search by name: PDF, image, AI, text, developer, maths and " +
    categories.length + " conversion categories. Free and private.",
  path: "/directory/",
  image: "/og/directory.jpg",
});
export default function Page() {
  const counts = new Map<string, number>();
  for (const tool of tools)
    counts.set(tool.category, (counts.get(tool.category) || 0) + 1);
  const sorted = categories
    .map(({ slug, name }) => ({ slug, name, count: counts.get(slug) || 0 }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
  return (
    <div className="inner bound">
      <div className="breadcrumbs">
        <a href="/">Workspace</a> / Directory
      </div>
      <h1>Tool directory</h1>
      <p className="lead">
        {tools.length.toLocaleString("en-US")} tools across {categories.length}{" "}
        categories.
      </p>
      <DirectoryBrowser
        categories={sorted}
        initial={tools
          .slice(0, 24)
          .map(({ slug, name, description, category }) => ({
            slug,
            name,
            description,
            category,
          }))}
        total={tools.length}
      />
      <AdSlot />
    </div>
  );
}
