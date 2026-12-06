import Activity from "../components/Activity";
import Directory from "../components/Directory";
import {
  ArrowRight,
  ArrowUpRight,
  Layers3,
  ShieldCheck,
  Monitor,
  LockKeyhole,
  ScanLine,
  Command,
  LayoutGrid,
} from "lucide-react";
import { HeroSearch } from "../components/Shell";
import { FeaturedTools } from "../components/Cards";
import { tools, toolMap, categories } from "../lib/registry";
export default function Home() {
  const chosen = [
    "merge-pdf",
    "remove-background",
    "json-formatter",
    "resize-image",
    "split-pdf",
    "word-counter",
    "percentage-change",
    "hex-to-rgb",
    "base64-encoder",
  ].flatMap((s) => toolMap.get(s) || []);
  return (
    <div className="home bound">
      <div className="context">
        <span className="contextdot" /> Personal workspace{" "}
        <span className="contextline" />
        <span className="contextmuted">Dashboard</span>
      </div>
      <section className="hero">
        <div className="herocopy">
          <div className="eyebrow heroeyebrow">
            <span /> THE TOOL LIBRARY
          </div>
          <h1>
            Your everyday <em>toolkit.</em>
          </h1>
          <span className="hand heronote" aria-hidden="true">
            <svg viewBox="0 0 60 34" width="46" height="26" fill="none">
              <path
                d="M56 5C40 3 18 8 8 27m0 0 1-11m-1 11 10-4"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            no uploads ever
          </span>
          <p>
            One workspace for your PDFs, images and everyday tasks.
            <br className="wide" /> Private by design. Ready when you are.
          </p>
          <HeroSearch />
        </div>
        <div className="artplate" aria-hidden="true">
          <img src="/art/ribbon.svg" alt="" />
          <span className="cross c1">+</span>
          <span className="cross c2">+</span>
          <span className="cross c3">+</span>
          <span className="cross c4">+</span>
        </div>
      </section>
      <section className="homepart">
        <div className="secthead">
          <div>
            <div className="eyebrow">
              <i /> WORKSPACES
            </div>
            <h2>Featured studios</h2>
          </div>
          <span className="local">
            <span /> Local processing
            <i className="hand">nothing leaves your device</i>
          </span>
        </div>
        <div className="studios">
          {[
            {
              slug: "pdf-workspace",
              name: "PDF Workspace",
              type: "DOCUMENT STUDIO",
              desc: "Merge, split and organize pages in one visual editor.",
              art: "pdf",
            },
            {
              slug: "image-studio",
              name: "Image Studio",
              type: "IMAGE STUDIO",
              desc: "Remove backgrounds, retouch photos and design with layers.",
              art: "image",
            },
          ].map((s, i) => (
            <a
              className={"studio studio" + i}
              key={s.slug}
              href={"/tools/" + s.slug + "/"}
            >
              <div>
                <div className="studioeyebrow">
                  {i === 0 ? <Layers3 size={13} /> : <ScanLine size={13} />}{" "}
                  {s.type}
                </div>
                <h3>{s.name}</h3>
                <p>{s.desc}</p>
                <b>
                  Open studio <ArrowRight size={15} />
                </b>
              </div>
              <img src={"/art/" + s.art + ".svg"} alt="" />
            </a>
          ))}
        </div>
      </section>
      <section className="homepart popular">
        <div className="secthead">
          <div>
            <div className="eyebrow">
              <i /> TOOLBOX
            </div>
            <h2>Popular tools</h2>
          </div>
          <a className="more" href="/directory/">
            Browse all tools <ArrowRight size={15} />
          </a>
        </div>
        <FeaturedTools items={chosen} />
      </section>
      <section className="homepart">
        <div className="secthead">
          <h2>Browse by category</h2>
          <a className="more" href="/directory/#categories">
            All categories <ArrowRight size={15} />
          </a>
        </div>
        <div className="categorychips">
          {categories.slice(0, 12).map((c) => (
            <a key={c.slug} href={"/categories/" + c.slug + "/"}>
              {c.name}
              <ArrowUpRight size={14} />
            </a>
          ))}
        </div>
      </section>
      <Activity />
      <Directory mode="recent" />
      <section className="homepart maker" aria-labelledby="maker-title">
        <div className="secthead">
          <div>
            <div className="eyebrow">
              <i /> FROM THE SAME MAKER
            </div>
            <h2 id="maker-title">
              More free tools, <em>made with care.</em>
            </h2>
          </div>
          <span className="hand makernote">try these too</span>
        </div>
        <div className="makergrid">
          {[
            {
              name: "Font Studio",
              href: "https://fontstudio-website.vercel.app/",
              note: "turn handwriting into a font",
              desc: "Photograph your handwriting and get an installable TTF, OTF, WOFF or WOFF2 font. Edit glyphs, kerning and spacing. Free, open source and processed on your device.",
            },
            {
              name: "Postcraft",
              href: "https://postcraft-plum.vercel.app/",
              note: "send beautiful email",
              desc: "Compose polished emails from 14 hand-built templates with a live desktop and mobile preview, then send through your own Gmail, Outlook or SMTP account. No tracking pixels.",
            },
            {
              name: "Crawlora",
              href: "https://crawlora-website.vercel.app/",
              note: "audit your seo",
              desc: "A free, open-source SEO and website checker. Crawls up to 50 pages, runs 120+ checks and gives copy-ready fixes with a prioritised action plan.",
            },
          ].map((m) => (
            <a key={m.name} className="makercard" href={m.href} target="_blank" rel="noopener">
              <span className="hand">{m.note}</span>
              <h3>
                {m.name} <ArrowUpRight size={17} />
              </h3>
              <p>{m.desc}</p>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
