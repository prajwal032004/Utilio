import PdfLibrary from "../../../components/PdfLibrary";
import ImageLibrary from "../../../components/ImageLibrary";
import { notFound } from "next/navigation";
import { tools, categories, categoryMap } from "../../../lib/registry";
import { ToolCard } from "../../../components/Cards";
import { pageMeta, breadcrumbs, ld, abs } from "../../../lib/seo";
type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return categories.map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Props) {
  const { slug } = await params,
    c = categoryMap.get(slug);
  if (!c) return {};
  const n = tools.filter((t) => t.category === slug).length;
  return pageMeta({
    title: c.name + " — " + n + " free online tools",
    socialTitle: c.name + " | UTLIO",
    description:
      c.description.replace(/\.?$/, ".") +
      " " + n + " free tools that run privately in your browser, with no uploads.",
    path: "/categories/" + slug + "/",
    image: "/og/categories/" + slug + ".jpg",
  });
}
export default async function Page({ params }: Props) {
  const { slug } = await params,
    c = categoryMap.get(slug);
  if (!c) notFound();
  const list = tools.filter((t) => t.category === slug);
  return (
    <div className="inner bound">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ld([
            {
              "@context": "https://schema.org",
              "@type": "CollectionPage",
              name: c.name,
              description: c.description,
              url: abs("/categories/" + slug + "/"),
              isPartOf: { "@id": abs("/#website") },
              mainEntity: {
                "@type": "ItemList",
                numberOfItems: list.length,
                itemListElement: list.slice(0, 50).map((t, i) => ({
                  "@type": "ListItem",
                  position: i + 1,
                  name: t.name,
                  url: abs("/tools/" + t.slug + "/"),
                })),
              },
            },
            breadcrumbs([
              ["Workspace", "/"],
              ["Directory", "/directory/"],
              [c.name, "/categories/" + slug + "/"],
            ]),
          ]),
        }}
      />
      <nav className="breadcrumbs">
        <a href="/">Workspace</a> / <a href="/directory/">Directory</a> /{" "}
        {c.name}
      </nav>
      <h1>{c.name}</h1>
      <p className="lead">{c.description}</p>
      {slug === "pdf" ? (
        <PdfLibrary />
      ) : slug === "image" ? (
        <ImageLibrary />
      ) : (
        <div className="toolgrid">
          {tools
            .filter((t) => t.category === slug)
            .map((t) => (
              <ToolCard key={t.slug} t={t} />
            ))}
        </div>
      )}
    </div>
  );
}
