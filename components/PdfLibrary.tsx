import { pdfGroups, pdfUtilities, groupSlug } from "../lib/pdf-library";
import { ToolCard } from "./Cards";
import { ArrowUpRight, Layers3, BookOpen } from "lucide-react";
export default function PdfLibrary() {
  return (
    <>
      <div className="pdf-portals">
        <a href="/tools/pdf-viewer/">
          <BookOpen />
          <div>
            <h2>Document reader</h2>
            <p>Preview pages, select text and search your document.</p>
          </div>
          <ArrowUpRight />
        </a>
        <a href="/tools/pdf-workspace/">
          <Layers3 />
          <div>
            <h2>Page editor</h2>
            <p>Merge, split, rotate and arrange pages before export.</p>
          </div>
          <ArrowUpRight />
        </a>
      </div>
      <div className="pdf-library">
        <nav aria-label="PDF tool families">
          {pdfGroups.map((g) => (
            <a key={g} href={"#" + groupSlug(g)}>
              {g.replace(/^PDF /, "")}
              <small>{pdfUtilities.filter((t) => t.group === g).length}</small>
            </a>
          ))}
        </nav>
        <div>
          {pdfGroups.map((g) => (
            <section key={g} id={groupSlug(g)}>
              <h2 className="subheading">{g}</h2>
              <div className="toolgrid">
                {pdfUtilities
                  .filter((t) => t.group === g)
                  .map((t) => (
                    <ToolCard key={t.slug} t={{ ...t, category: "pdf" }} />
                  ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
