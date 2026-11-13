"use client";
import dynamic from "next/dynamic";
const loading = () => (
  <p role="status" className="workspace-loading">
    Preparing your workspace…
  </p>
);
const PdfRead=dynamic(()=>import('./PdfReadTool'),{ssr:false,loading}),PdfInspect=dynamic(()=>import('./PdfInspectTool'),{ssr:false,loading}),PdfConvert=dynamic(()=>import('./PdfConvertTool'),{ssr:false,loading});
const Media = dynamic(() => import("./MediaEditor"), { ssr: false, loading });
const Pdf = dynamic(() => import("./PdfEditor"), { ssr: false, loading }),
  Image = dynamic(() => import("./ImageEditor"), { ssr: false, loading }),
  Utility = dynamic(() => import("./Utility"), { ssr: false, loading });
export default function Editor({
  slug,
  category,engine,
}: {
  slug: string;
  category: string;
  engine?:'read'|'convert'|'inspect';
}) {
  if(engine==='read')return <PdfRead slug={slug}/>;if(engine==='inspect')return <PdfInspect slug={slug}/>;if(engine==='convert')return <PdfConvert slug={slug}/>;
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
