import { AdSlot } from "../../components/Consent";
import Directory from "../../components/Directory";
import { tools, categories } from "../../lib/registry";
export const metadata = {
  title: "All tools and categories",
  description: "Browse the alphabetical directory of browser-based utilities.",
  alternates: { canonical: "/directory/" },
};
export default function Page() {
  const sorted = [...categories].sort((a, b) => a.name.localeCompare(b.name));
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
      <Directory initial={tools.slice(0, 24)} />
      <h2 id="categories" className="subheading">
        Categories A–Z
      </h2>
      <div className="categorylist">
        {sorted.map((c) => (
          <a key={c.slug} href={"/categories/" + c.slug + "/"}>
            {c.name}
          </a>
        ))}
      </div>
      <AdSlot />
    </div>
  );
}
