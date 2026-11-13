import { imageTools, type StudioMode } from "../lib/image-tools";
import { ToolCard } from "./Cards";
const groups: { mode: StudioMode; name: string }[] = [
  { mode: "background", name: "Background tools" },
  { mode: "ai", name: "AI image tools" },
  { mode: "portrait", name: "Face-aware editing" },
  { mode: "design", name: "Layers, drawing and design" },
  { mode: "retouch", name: "Portrait retouch" },
  { mode: "edit", name: "Photo editing and batch export" },
];
export default function ImageLibrary() {
  return (
    <div>
      <nav className="categorychips" aria-label="Image tool groups">
        {groups.map((g) => (
          <a key={g.mode} href={"#image-" + g.mode}>
            {g.name}
          </a>
        ))}
      </nav>
      {groups.map((g) => (
        <section key={g.mode} id={"image-" + g.mode}>
          <h2 className="subheading">{g.name}</h2>
          <div className="toolgrid">
            {imageTools
              .filter((t) => t.mode === g.mode)
              .map((t) => (
                <ToolCard key={t.slug} t={{ ...t, category: "image" }} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
