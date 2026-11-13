export const presets = [
  { slug: "instagram-post", name: "Instagram post", width: 1080, height: 1080 },
  {
    slug: "instagram-story",
    name: "Instagram story",
    width: 1080,
    height: 1920,
  },
  {
    slug: "youtube-thumbnail",
    name: "YouTube thumbnail",
    width: 1280,
    height: 720,
  },
  {
    slug: "linkedin-banner",
    name: "LinkedIn banner",
    width: 1584,
    height: 396,
  },
  { slug: "pinterest-pin", name: "Pinterest pin", width: 1000, height: 1500 },
  { slug: "facebook-cover", name: "Facebook cover", width: 851, height: 315 },
] as const;
export type OutputFrame = {
  width: number;
  height: number;
  fit: "contain" | "cover";
  color: string;
};
