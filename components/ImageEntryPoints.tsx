import { imageToolMap } from "../lib/image-tools";
import ImageToolIcon from "./ImageToolIcon";
export default function ImageEntryPoints() {
  return (
    <nav className="image-entrypoints" aria-label="Explore image tools">
      <a className="image-browse" href="/categories/image/">
        Browse image tools ↗
      </a>
      {[
        "remove-background",
        "ai-remove-object",
        "ai-upscale-image",
        "ai-expand-image",
        "image-designer",
        "retouch-image",
      ].map((s) => (
        <a key={s} href={"/tools/" + s + "/"}>
          <ImageToolIcon slug={s} size={16} />
          {imageToolMap.get(s)?.name}
        </a>
      ))}
    </nav>
  );
}
