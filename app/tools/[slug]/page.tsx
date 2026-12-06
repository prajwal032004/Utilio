import { toolBySlug } from "../../../lib/catalog";
import { pdfBySlug } from "../../../lib/pdf-library";
import { imageToolMap } from "../../../lib/image-tools";
import { notFound } from "next/navigation";
import { tools, toolMap, categoryMap, origin } from "../../../lib/registry";
import Editor from "../../../components/Editor";
import { ToolCard, Save, Track } from "../../../components/Cards";
import { pageMeta, breadcrumbs, ld, abs } from "../../../lib/seo";
type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return tools.map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Props) {
  const { slug } = await params,
    t = toolMap.get(slug);
  if (!t) return {};
  const c = categoryMap.get(t.category);
  return pageMeta({
    title: t.name + " — free online, no upload",
    socialTitle: t.name + " | UTLIO",
    description:
      t.description.replace(/\.?$/, ".") +
      " Free, private and runs entirely in your browser. No sign-up, no uploads.",
    path: "/tools/" + slug + "/",
    image: "/og/tools/" + slug + ".jpg",
    imageAlt: t.name + " — " + (c?.name ?? "UTLIO tool"),
    keywords: [t.name, t.name + " online", t.name + " free", c?.name ?? "", "no upload", "private", "UTLIO"].filter(Boolean),
  });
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
          __html: ld([
            {
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: t.name,
              description: t.description,
              url: origin + "/tools/" + slug + "/",
              image: abs("/og/tools/" + slug + ".jpg"),
              applicationCategory: "UtilitiesApplication",
              applicationSubCategory: c.name,
              operatingSystem: "Any (web browser)",
              isAccessibleForFree: true,
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
              isPartOf: { "@id": abs("/#website") },
              creator: { "@id": abs("/#creator") },
            },
            breadcrumbs([
              ["Workspace", "/"],
              [c.name, "/categories/" + t.category + "/"],
              [t.name, "/tools/" + slug + "/"],
            ]),
            {
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: [
                ...(detail ? [[detail.faq.question, detail.faq.answer]] : []),
                [
                  "Where is my input processed?",
                  t.name + " runs in your browser. Closing the tab discards the working input. Download any results you want to keep.",
                ],
              ].map(([q, a]) => ({
                "@type": "Question",
                name: q,
                acceptedAnswer: { "@type": "Answer", text: a },
              })),
            },
          ]),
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
        <h2>
          Using {t.name}{" "}
          <span className="hand handtag">stays on your device</span>
        </h2>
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
