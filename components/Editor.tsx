"use client";
import dynamic from "next/dynamic";
const loading = () => (
  <p role="status" className="workspace-loading">
    Preparing your workspace…
  </p>
);
const Media = dynamic(() => import("./MediaEditor"), { ssr: false, loading });
const Pdf = dynamic(() => import("./PdfEditor"), { ssr: false, loading }),
  Image = dynamic(() => import("./ImageEditor"), { ssr: false, loading }),
  Utility = dynamic(() => import("./Utility"), { ssr: false, loading });
export default function Editor({
  slug,
  category,
}: {
  slug: string;
  category: string;
}) {
  return category === "media" ? (
    <Media tool={slug} />
  ) : category === "pdf" ? (
    <Pdf tool={slug} />
  ) : category === "image" ? (
    <Image tool={slug} />
  ) : (
    <Utility slug={slug} />
  );
}
