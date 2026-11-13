import { imageToolMap } from "../lib/image-tools";
export default function ImageToolIcon({
  slug,
  size = 21,
}: {
  slug: string;
  size?: number;
}) {
  const tool = imageToolMap.get(slug);
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={tool?.path || "M4 4h16v16H4z M6 16l5-6 7 6"} />
    </svg>
  );
}
