export const controls = [
  ["exposure", "Exposure", -2, 2, 0.05],
  ["contrast", "Contrast", -80, 100, 1],
  ["brightness", "Brightness", -60, 60, 1],
  ["shadows", "Shadows", -100, 100, 1],
  ["highlights", "Highlights", -100, 100, 1],
  ["white", "Whites", -60, 60, 1],
  ["black", "Blacks", -60, 60, 1],
  ["gamma", "Midtone curve", -100, 100, 1],
  ["saturation", "Saturation", -100, 100, 1],
  ["vibrance", "Vibrance", -100, 100, 1],
  ["hue", "Hue", -180, 180, 1],
  ["warmth", "Temperature", -100, 100, 1],
  ["tint", "Tint", -100, 100, 1],
  ["red", "Red balance", -80, 80, 1],
  ["green", "Green balance", -80, 80, 1],
  ["blue", "Blue balance", -80, 80, 1],
  ["fade", "Fade", 0, 100, 1],
  ["vignette", "Vignette", 0, 100, 1],
  ["grain", "Grain", 0, 100, 1],
  ["sharp", "Sharpness", 0, 100, 1],
] as const;
export const looks = [
  "Original",
  "Silver",
  "Instant film",
  "Cinema",
  "Warm portrait",
  "Cool chrome",
  "Sepia",
  "Duotone",
  "Solarize",
  "Poster",
  "Pencil sketch",
  "Pixel mosaic",
  "Chromatic shift",
] as const;
export type PhotoGrade = Partial<
  Record<(typeof controls)[number][0], number>
> & {
  look?: (typeof looks)[number];
  strength?: number;
  flipX?: boolean;
  flipY?: boolean;
  straighten?: number;
  curve?: number[];
  levels?: [number,number];
  selective?: {source:string;target:string;width:number;amount:number;splash:boolean};
};
