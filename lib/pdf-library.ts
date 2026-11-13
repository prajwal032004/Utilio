import { pdfReadTools } from "./pdf-read-tools";
import { pdfInspectTools } from "./pdf-inspect-tools";
import { pdfConvertTools } from "./pdf-convert-tools";
export type PdfEntry = {
  slug: string;
  name: string;
  description: string;
  group: string;
  engine: "read" | "inspect" | "convert";
};
const entries = (
  items: readonly {
    slug: string;
    name: string;
    description: string;
    group: string;
  }[],
  engine: PdfEntry["engine"],
): PdfEntry[] =>
  items.map((t) => ({
    ...t,
    engine,
    group:
      t.slug === "protect-pdf"
        ? "PDF Security"
        : t.group === "Optimize & secure"
          ? "PDF Compression"
          : t.group === "View & review"
            ? "PDF Viewer & Reader"
            : t.group,
  }));
export const pdfUtilities = [
  ...entries(pdfConvertTools, "convert"),
  ...entries(pdfReadTools, "read"),
  ...entries(pdfInspectTools, "inspect"),
];
export const pdfBySlug = new Map(pdfUtilities.map((t) => [t.slug, t]));
export const pdfGroups = [
  "PDF Conversion",
  "PDF Compression",
  "PDF Extraction",
  "PDF Security",
  "PDF OCR",
  "PDF Analysis",
  "PDF Accessibility",
  "PDF Validation",
  "PDF Viewer & Reader",
  "PDF Signature & Forms",
  "PDF Printing",
  "PDF Developer",
].filter((g) => pdfUtilities.some((t) => t.group === g));
export const groupSlug = (group: string) =>
  group
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");
