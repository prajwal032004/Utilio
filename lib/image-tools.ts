import { presets } from "./image-presets";
export type StudioMode =
  "edit" | "background" | "ai" | "design" | "retouch" | "portrait";
export type ImageTool = {
  slug: string;
  name: string;
  description: string;
  mode: StudioMode;
  path: string;
};
const tool = (
  slug: string,
  name: string,
  description: string,
  mode: StudioMode,
  path: string,
): ImageTool => ({ slug, name, description, mode, path });
export const imageTools = [
  ...[
    [
      "ai-portrait-retouch",
      "AI portrait retouch",
      "M4 9V4h5 M15 4h5v5 M17 10q0 7-5 8-5-1-5-8 M9 11h1 M14 11h1",
    ],
    [
      "ai-skin-smoothing",
      "AI skin smoothing",
      "M5 3q7 2 13 0l1 7q0 7-7 11-7-4-7-10z M8 13q4 2 8 0",
    ],
    [
      "ai-teeth-whitening",
      "AI teeth whitening",
      "M2 10q10-7 20 0-2 9-10 9T2 10z M3 10q9 4 18 0 M8 11v3 M12 12v3 M16 11v3",
    ],
    [
      "ai-eye-brightening",
      "AI eye brightening",
      "M2 13q9-12 20 0-10 10-20 0z M15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M18 2v4 M16 4h4",
    ],
    [
      "ai-lipstick",
      "AI lipstick",
      "M2 13l7-5 3 2 3-2 7 5q-10 12-20 0z M3 13q5-1 9 0t9 0",
    ],
    [
      "ai-blush",
      "AI blush",
      "M5 7q7-5 14 0v4q-1 7-7 10-6-3-7-10z M6 13l3-1 M15 12l3 1",
    ],
  ].map(([slug, name, path]) =>
    tool(
      slug,
      name,
      "Detect facial landmarks and adjust the effect on a local portrait.",
      "portrait",
      path,
    ),
  ),
  tool(
    "image-studio",
    "Photo editor",
    "Crop, rotate, adjust colour and compare edits before exporting.",
    "edit",
    "M3 6h18v12H3z M5 16l5-6 4 4 2-2 3 4 M16 9h.1",
  ),
  tool(
    "remove-background",
    "AI background remover",
    "Isolate the main subject, refine its edges and export a transparent PNG.",
    "background",
    "M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5 M9 11a3 3 0 1 1 6 0 M7 17q5-8 10 0",
  ),
  tool(
    "blur-background",
    "Portrait background blur",
    "Separate the subject and soften the background.",
    "background",
    "M3 6h5 M2 10h4 M3 14h5 M5 18h4 M12 9a3 3 0 1 1 6 0 3 3 0 1 1-6 0 M10 20q.5-7 5-7t6 7z",
  ),
  tool(
    "gradient-background",
    "Gradient background",
    "Set a subject against a two-colour gradient.",
    "background",
    "M3 4h18v16H3z M5 16L16 5 M8 18l11-11 M13 18l6-6",
  ),
  tool(
    "product-background",
    "Product photo background",
    "Place a cutout on a clean white background.",
    "background",
    "M3 9l9-5 9 5-9 5z M4 10v7l8 4 8-4v-7 M12 14v7",
  ),
  tool(
    "replace-background",
    "Replace background",
    "Composite a cutout over a second image.",
    "background",
    "M3 5h14v12H3z M7 20h14V9 M5 14l4-5 5 5 M12 8h.1",
  ),
  tool(
    "chroma-key",
    "Chroma key",
    "Remove a sampled background colour with adjustable tolerance.",
    "background",
    "M3 3h9v9H3z M18 6a3 3 0 1 1 0 6 3 3 0 1 1 0-6 M15 11l-7 9H5v-3l7-8",
  ),
  tool(
    "ai-upscale-image",
    "AI image upscaler",
    "Enlarge an image with a locally executed super-resolution model.",
    "ai",
    "M3 13v8h8v-8z M12 3h9v9 M21 3l-8 8 M4 5h4 M6 3v4",
  ),
  tool(
    "ai-remove-object",
    "Object removal",
    "Brush over an unwanted detail and reconstruct the selected area.",
    "ai",
    "M3 14l9-10 8 7-8 10H9z M8 9l8 7 M14 21h7",
  ),
  tool(
    "ai-style-transfer",
    "AI style transfer",
    "Restyle a photograph with a trained mosaic style network.",
    "ai",
    "M3 5l7-2 2 6-7 3z M13 4h8l-2 8-5-2z M5 14l7-3 6 9H6z",
  ),
  tool(
    "photo-effects",
    "Effects and filters",
    "Apply film, duotone, monochrome, sketch and other adjustable looks.",
    "edit",
    "M5 5h14v14H5z M5 15l10-10 M9 19l10-10 M3 21l3-3",
  ),
  tool(
    "image-color-grading",
    "Colour grading",
    "Adjust exposure, hue, tonal balance, curves and vibrance.",
    "edit",
    "M3 3v17h18 M5 17c6 0 4-11 9-11h5 M8 15h.1 M15 6h.1",
  ),
  tool(
    "retouch-image",
    "Portrait retouch",
    "Paint local smoothing, brightening and colour corrections onto a photograph.",
    "retouch",
    "M5 19c-2-3 1-5 4-5l3 3c-1 4-5 5-8 3 M10 14l8-10q3-2 3 1l-8 11",
  ),
  tool(
    "image-designer",
    "Graphic designer",
    "Compose a design with editable photo, text, sticker and shape layers.",
    "design",
    "M3 5h18v14H3z M7 15l4-8 4 8 M9 12h4 M16 9h2 M16 12h2",
  ),
  tool(
    "draw-on-image",
    "Drawing canvas",
    "Draw on a separate layer and adjust your brush.",
    "design",
    "M3 20l2-6L16 3l4 4L9 18z M13 6l4 4 M12 20q3-3 5-1t4 0",
  ),
  tool(
    "add-text-to-image",
    "Text on image",
    "Create and position editable text layers.",
    "design",
    "M4 5h16v4 M4 9V5 M12 5v15 M8 20h8",
  ),
  tool(
    "add-stickers-to-image",
    "Sticker studio",
    "Arrange illustrated stickers over an image.",
    "design",
    "M4 4h16v10l-6 6H4z M14 20v-6h6 M8 10h.1 M14 10h.1 M8 13q2 3 5 1",
  ),
  tool(
    "photo-collage",
    "Collage maker",
    "Combine photographs in a single canvas with editable layers.",
    "design",
    "M3 4h18v16H3z M11 4v16 M11 12h10 M3 15l4-4 4 4",
  ),
  tool(
    "image-templates",
    "Design templates",
    "Start a graphic with a reusable template and customize its layers.",
    "design",
    "M3 4h14v12H3z M7 19h14V8 M6 7h7 M6 10h4",
  ),
  tool(
    "image-layers",
    "Layer editor",
    "Reorder, transform, hide and blend layers in a composition.",
    "design",
    "M3 8l9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  ),
  tool(
    "blend-images",
    "Blend images",
    "Combine images using layer opacity and compositing modes.",
    "design",
    "M14 13a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M22 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0z",
  ),
  tool(
    "image-project-editor",
    "Image projects",
    "Save and reopen editable design projects.",
    "design",
    "M3 6h7l2 2h9v12H3z M7 12h10 M7 15h7",
  ),
  tool(
    "crop-image",
    "Crop image",
    "Choose the portion of an image to keep.",
    "edit",
    "M6 2v16h16 M2 6h16v16 M10 14l8-8",
  ),
  tool(
    "resize-image",
    "Resize image",
    "Scale images and inspect their new dimensions.",
    "edit",
    "M3 9v12h12 M21 3l-8 8 M14 3h7v7 M6 15l3 3",
  ),
  tool(
    "compress-image",
    "Compress image",
    "Adjust encoding quality and compare the downloadable result.",
    "edit",
    "M3 4l6 6 M4 10h5V5 M21 20l-6-6 M15 19v-5h5 M3 16h6 M15 8h6",
  ),
  tool(
    "convert-image",
    "Convert image",
    "Encode images as PNG, JPEG or WebP in your browser.",
    "edit",
    "M3 7h15l-3-3 M21 17H6l3 3 M18 7l-3 3 M6 17l3-3",
  ),
  tool(
    "watermark-image",
    "Watermark image",
    "Apply a text watermark to one image or a selected batch.",
    "edit",
    "M6 14h12l2 4H4z M9 14l1-6a3 3 0 1 1 4 0l1 6 M5 21h14",
  ),
  tool(
    "ai-expand-image",
    "AI image expand",
    "Extend the canvas and use learned inpainting to fill outside the original image.",
    "ai",
    "M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5 M8 8h8v8H8z",
  ),
  tool(
    "image-palette",
    "Image colour palette",
    "Sample dominant colours from an image and copy their hex codes.",
    "edit",
    "M4 7a8 8 0 1 1 10 12q-2 0-2-2t-3-1q-5 2-5-4z M7 9h.1 M11 6h.1 M16 8h.1",
  ),
  ...presets.map((p, i) =>
    tool(
      p.slug + "-resizer",
      p.name + " resizer",
      "Fit or crop an image to " + p.width + " × " + p.height + " pixels.",
      "edit",
      [
        "M3 3h18v18H3z M7 7h10v10H7z M15 5h.1",
        "M7 2h10v20H7z M10 5h4 M11 19h2",
        "M2 5h20v14H2z M10 8l6 4-6 4z",
        "M2 8h20v8H2z M5 12h4 M12 11h7",
        "M6 2h12v20H6z M9 16l2-8q5-3 5 2t-4 3",
        "M2 7h20v10H2z M4 15l5-5 4 3 2-2 4 4",
      ][i],
    ),
  ),
  tool(
    "image-metadata",
    "Image metadata",
    "Inspect dimensions, format and available camera metadata.",
    "edit",
    "M4 3h11l5 5v13H4z M14 3v6h6 M8 13h8 M8 17h5",
  ),
  tool(
    "batch-images",
    "Batch image tools",
    "Apply settings to selected images and download an ordered ZIP.",
    "edit",
    "M3 3h13v12H3z M7 18h12V7 M10 21h12V10 M5 12l4-5 4 5",
  ),
];
export const imageToolMap = new Map(imageTools.map((t) => [t.slug, t]));
