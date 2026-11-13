import { notFound } from "next/navigation";
import { siteInfo } from "../../lib/site-info";
import { Consent } from "../../components/Consent";
type Props = { params: Promise<{ info: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(siteInfo).map((info) => ({ info }));
}
export async function generateMetadata({ params }: Props) {
  const { info } = await params,
    entry = siteInfo[info];
  return {
    title: entry?.title,
    description: entry?.intro,
    alternates: { canonical: "/" + info + "/" },
  };
}
export default async function Page({ params }: Props) {
  const { info } = await params,
    entry = siteInfo[info];
  if (!entry) notFound();
  return (
    <div className="bound inner">
      <nav className="breadcrumbs">
        <a href="/">Workspace</a> / {entry.title}
      </nav>
      <h1>{entry.title}</h1>
      <p className="lead">{entry.intro}</p>
      <div className="info-layout">
        <nav aria-label="On this page">
          {entry.sections.map(([title], i) => (
            <a href={"#section-" + i} key={title}>
              {title}
            </a>
          ))}
        </nav>
        <article>
          {entry.sections.map(([title, body], i) => (
            <section className="info-section" id={"section-" + i} key={title}>
              <h2>{title}</h2>
              <p>{body}</p>
            </section>
          ))}
          {info === "cookies" && <Consent settings />}
          <a href="/settings/" className="secondary">
            Open device settings
          </a>
        </article>
      </div>
    </div>
  );
}
