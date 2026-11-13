import { toolBySlug } from "../../../lib/catalog";
import { pdfBySlug } from "../../../lib/pdf-library";
import { imageToolMap } from "../../../lib/image-tools";
import { notFound } from "next/navigation";
import { tools, toolMap, categoryMap, origin } from "../../../lib/registry";
import Editor from "../../../components/Editor";
import { ToolCard, Save, Track } from "../../../components/Cards";
type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return tools.map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Props) {
  const { slug } = await params,
    t = toolMap.get(slug);
  return {
    title: t?.name,
    description: t?.description,
    alternates: { canonical: "/tools/" + slug + "/" },
    openGraph: {
      title: t?.name,
      description: t?.description,
      url: "/tools/" + slug + "/",
    },
  };
}
export default async function Page({ params }: Props) {
  const { slug } = await params,
    t = toolMap.get(slug);
  if (!t) notFound();
  const c = categoryMap.get(t.category)!;
  const detail = toolBySlug(slug);
  const group = tools
    .filter((x) => x.category === t.category && x.slug !== slug)
    .sort((a, b) =>
      t.category === "image"
        ? Number(
            imageToolMap.get(b.slug)?.mode === imageToolMap.get(slug)?.mode,
          ) -
          Number(
            imageToolMap.get(a.slug)?.mode === imageToolMap.get(slug)?.mode,
          )
        : 0,
    )
    .sort((a, b) =>
      t.category === "pdf"
        ? Number(pdfBySlug.get(b.slug)?.group === pdfBySlug.get(slug)?.group) -
          Number(pdfBySlug.get(a.slug)?.group === pdfBySlug.get(slug)?.group)
        : 0,
    )
    .slice(0, 3);
  return (
    <div className="inner bound">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: t.name,
            description: t.description,
            url: origin + "/tools/" + slug + "/",
            applicationCategory: "UtilitiesApplication",
            operatingSystem: "Web browser",
          }).replace(/</g, "\\u003c"),
        }}
      />
      <nav className="breadcrumbs">
        <a href="/">Workspace</a> /{" "}
        <a href={"/categories/" + t.category + "/"}>{c.name}</a>
      </nav>
      <div className="toolheading">
        <h1>{t.name}</h1>
        <Save slug={slug} />
      </div>
      <p className="lead">{t.description}</p>
      <Track slug={slug} />
      <Editor
        category={t.category}
        slug={slug}
        engine={pdfBySlug.get(slug)?.engine}
      />
      <section className="guide">
        <h2>Using {t.name}</h2>
        <p>
          {detail?.instructions ??
            "Open a file, make your changes and review the preview before downloading."}
        </p>
        <p>{t.example}</p>
        {detail && (
          <details>
            <summary>{detail.faq.question}</summary>
            <p>{detail.faq.answer}</p>
          </details>
        )}
        <details>
          <summary>Where is my input processed?</summary>
          <p>
            {t.name} runs in your browser. Closing the tab discards the working
            input. Download any results you want to keep.
          </p>
        </details>
      </section>
      {group.length > 0 && (
        <>
          <h2 className="subheading">Related tools</h2>
          <div className="toolgrid">
            {group.map((v) => (
              <ToolCard key={v.slug} t={v} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
