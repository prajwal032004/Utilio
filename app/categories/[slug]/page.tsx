import PdfLibrary from "../../../components/PdfLibrary";
import ImageLibrary from "../../../components/ImageLibrary";
import { notFound } from "next/navigation";
import { tools, categories, categoryMap } from "../../../lib/registry";
import { ToolCard } from "../../../components/Cards";
type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return categories.map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Props) {
  const { slug } = await params,
    c = categoryMap.get(slug);
  return {
    title: c?.name,
    description: c?.description,
    alternates: { canonical: "/categories/" + slug + "/" },
  };
}
export default async function Page({ params }: Props) {
  const { slug } = await params,
    c = categoryMap.get(slug);
  if (!c) notFound();
  return (
    <div className="inner bound">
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
