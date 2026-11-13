import { Consent } from "../../components/Consent";
import { notFound } from "next/navigation";
import { Preferences } from "../../components/Shell";
const pages: Record<string, [string, string, string]> = {
  about: [
    "About UTLIO",
    "UTLIO brings document, image and everyday utilities into a single browser workspace.",
    "The PDF and image studios provide a preview before export. The directory groups individual tools by task, and My toolkit keeps your frequent tools together on this device.",
  ],
  privacy: [
    "Privacy policy",
    "UTLIO processes file contents and utility inputs on your device. The application does not upload them or save them between visits.",
    "Your browser can store application assets, theme preferences, saved tools and recently visited tool names. The hosting provider receives ordinary page and asset requests. Downloads are saved according to your browser settings.",
  ],
  terms: [
    "Terms of use",
    "Keep a copy of your original documents and check the exported result before relying on it. Browser capabilities and available memory affect which files can be processed.",
    "Use files you have permission to process. Calculators provide informational results and are subject to rounding and the assumptions displayed by each tool.",
  ],
  contact: [
    "Contact",
    "When reporting a problem, include the tool name, browser version and steps that reproduce it. For file-processing issues, include the format and approximate size.",
    "Share that report with the operator who provided this installation. Keep personal documents and their contents out of your report.",
  ],
  cookies: [
    "Cookies and local data",
    "UTLIO uses browser storage for your theme, bookmarks and recent tools. Uploaded files stay in working memory.",
    "This installation does not run advertising or analytics scripts by default. Clearing your preferences removes UTLIO bookmarks, history and theme settings on this device.",
  ],
};
type Props = { params: Promise<{ info: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(pages).map((info) => ({ info }));
}
export async function generateMetadata({ params }: Props) {
  const { info } = await params;
  return {
    title: pages[info]?.[0],
    description: pages[info]?.[1],
    alternates: { canonical: "/" + info + "/" },
  };
}
export default async function Page({ params }: Props) {
  const { info } = await params,
    data = pages[info];
  if (!data) notFound();
  return (
    <div className="inner bound">
      <nav className="breadcrumbs">
        <a href="/">Workspace</a> / {data[0]}
      </nav>
      <article className="infobox">
        <h1>{data[0]}</h1>
        <p>{data[1]}</p>
        <p>{data[2]}</p>
        {["cookies", "privacy"].includes(info) && (
          <>
            <Preferences />
            {info === "cookies" && <Consent settings />}
          </>
        )}
      </article>
    </div>
  );
}
