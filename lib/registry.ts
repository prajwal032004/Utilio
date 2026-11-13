import { categories as baseCategories, tools as baseTools } from "./catalog";
const pdf = [
  [
    "pdf-workspace",
    "PDF Workspace",
    "Merge, split and organize documents in one visual editor.",
  ],
  [
    "merge-pdf",
    "Merge PDF",
    "Combine documents and arrange their pages before export.",
  ],
  [
    "split-pdf",
    "Split PDF",
    "Divide a document into separate files by page range.",
  ],
  [
    "rotate-pdf",
    "Rotate PDF",
    "Turn individual pages and check their orientation.",
  ],
  [
    "extract-pdf",
    "Extract PDF pages",
    "Select pages and save a smaller document.",
  ],
  [
    "reorder-pdf",
    "Reorder PDF pages",
    "Move pages across documents in a single workspace.",
  ],
];
const image = [
  [
    "image-studio",
    "Image Studio",
    "Fine-tune, transform and export images in batches.",
  ],
  [
    "compress-image",
    "Compress image",
    "Adjust quality and compare the encoded image before saving.",
  ],
  [
    "resize-image",
    "Resize image",
    "Scale images to new dimensions and preview the results.",
  ],
  ["crop-image", "Crop image", "Choose the portion of an image to keep."],
  [
    "convert-image",
    "Convert image",
    "Export images in a supported browser format.",
  ],
  [
    "watermark-image",
    "Watermark image",
    "Add a text watermark before exporting.",
  ],
];
export const categories = [
  {
    slug: "pdf",
    name: "PDF tools",
    description: "Assemble and edit document pages.",
  },
  {
    slug: "image",
    name: "Image tools",
    description: "Transform, compare and export images.",
  },
  {
    slug: "media",
    name: "Audio and video",
    description: "Trim a sound or capture a video frame in your browser.",
  },
  ...baseCategories,
];
export const tools = [
  ...[
    [pdf, "pdf"],
    [image, "image"],
  ].flatMap(([rows, cat]) =>
    (rows as string[][]).map(([slug, name, description]) => ({
      slug,
      name,
      description,
      category: cat as string,
      keywords: [cat as string],
      example:
        cat === "pdf"
          ? "Combine a cover and a report, then move the cover to page one."
          : "Choose a photo and compare the original with your export.",
    })),
  ),
  ...[
    ["trim-audio", "Trim audio", "Select an interval and export a WAV file."],
    [
      "video-frame",
      "Capture video frame",
      "Seek through a video and save the current frame.",
    ],
  ].map(([slug, name, description]) => ({
    slug,
    name,
    description,
    category: "media",
    keywords: ["media"],
    example:
      slug === "trim-audio"
        ? "Choose a short sound and trim its start and end."
        : "Open a video and seek to the frame you want to save.",
  })),
  ...baseTools,
];
export const toolMap = new Map(tools.map((t) => [t.slug, t]));
export const categoryMap = new Map(categories.map((c) => [c.slug, c]));
export const origin =
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://utlio-local-studio.grainymars1.chatgpt.site";
