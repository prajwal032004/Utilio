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
export const metadata = { alternates: { canonical: "/" } };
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
    </div>
  );
}
