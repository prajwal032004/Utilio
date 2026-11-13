const clamp = (n) => Math.min(255, Math.max(0, n));
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
function hue(r, g, b) {
  const hi = Math.max(r, g, b),
    lo = Math.min(r, g, b),
    d = hi - lo;
  if (d < 0.0001) return 0;
  const sector =
    hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (sector * 60 + 360) % 360;
}
function hex(s) {
  const n = parseInt(s.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
export function gradePixels(image, options = {}) {
  const a = image.data,
    w = image.width,
    h = image.height,
    v = (k) => Number(options[k]) || 0;
  const look = options.look || "Original",
    strength = (options.strength ?? 100) / 100;
  const exposure = 2 ** v("exposure"),
    contrast = 1 + v("contrast") / 100,
    gamma = 2 ** (-v("gamma") / 100),
    sat = 1 + v("saturation") / 100,
    vibrance = v("vibrance") / 100;
  const angle = (v("hue") * Math.PI) / 180,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const reds = v("red") + v("warmth") * 0.35 + v("tint") * 0.12,
    greens = v("green") - v("tint") * 0.28,
    blues = v("blue") - v("warmth") * 0.35 + v("tint") * 0.12;
  const fade = v("fade") * 0.004,
    grain = v("grain") * 0.75,
    vig = v("vignette") * 0.009,
    brightness = v("brightness") * 1.5;
  const shadows = v("shadows"),
    highlights = v("highlights"),
    white = v("white"),
    black = v("black"),
    sharp = v("sharp") / 90;
  const spatial =
      sharp ||
      ["Pencil sketch", "Chromatic shift", "Pixel mosaic"].includes(look),
    copy = spatial ? new Uint8ClampedArray(a) : a;
  const lut = Array.from(
    { length: 256 },
    (_, i) =>
      255 *
      (clamp((i * exposure - 128) * contrast + 128 + brightness) / 255) **
        gamma,
  );
  if (options.levels || options.curve) {
    const [lo, hi] = options.levels || [0, 255],
      curve = options.curve;
    for (let i = 0; i < 256; i++) {
      const norm = clamp(((lut[i] - lo) * 255) / (hi - lo));
      if (curve) {
        const x = norm / 63.75,
          j = Math.min(3, Math.floor(x));
        lut[i] = curve[j] + (curve[j + 1] - curve[j]) * (x - j);
      } else lut[i] = norm;
    }
  }
  const target = options.selective,
    selected = target ? hex(target.source) : [],
    newColour = target ? hex(target.target) : [],
    selectedHue = target ? hue(...selected) : 0,
    replaceLum = target ? luma(...newColour) : 0;
  const step = Math.max(2, Math.round(Math.min(w, h) / 70)),
    shift = Math.max(1, Math.round(w / 220));
  for (let y = 0; y < h; y++)
    for (let x = 0, i = y * w * 4; x < w; x++, i += 4) {
      let r = copy[i],
        g = copy[i + 1],
        b = copy[i + 2],
        lum = luma(r, g, b) / 255;
      const adj =
        shadows * (1 - lum) ** 3 * 0.85 +
        highlights * lum ** 3 * 0.85 +
        white * lum ** 5 -
        black * (1 - lum) ** 5;
      r = lut[r] + reds + adj;
      g = lut[g] + greens + adj;
      b = lut[b] + blues + adj;
      let L = luma(r, g, b),
        chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255,
        sv = sat * (1 + vibrance * (1 - Math.min(1, chroma)));
      r = L + (r - L) * sv;
      g = L + (g - L) * sv;
      b = L + (b - L) * sv;
      if (angle) {
        const u = b - L,
          v = r - L;
        r = L + c * v - s * u;
        b = L + s * v + c * u;
        g = (L - 0.2126 * r - 0.0722 * b) / 0.7152;
      }
      if (sharp && x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        const di = w * 4;
        const detail = (j) =>
          copy[i + j] -
          (copy[i - 4 + j] +
            copy[i + 4 + j] +
            copy[i - di + j] +
            copy[i + di + j]) /
            4;
        r += detail(0) * sharp;
        g += detail(1) * sharp;
        b += detail(2) * sharp;
      }
      if (target && (target.amount || target.splash)) {
        const distance = Math.abs(hue(r, g, b) - selectedHue);
        const match =
          Math.max(0, 1 - Math.min(distance, 360 - distance) / target.width) *
          Math.min(1, Math.max(0, chroma) * 12);
        if (target.splash) {
          r = L + (r - L) * match;
          g = L + (g - L) * match;
          b = L + (b - L) * match;
        }
        const a = (target.amount * match) / 100;
        r += (newColour[0] + L - replaceLum - r) * a;
        g += (newColour[1] + L - replaceLum - g) * a;
        b += (newColour[2] + L - replaceLum - b) * a;
      }
      let R = r,
        G = g,
        B = b;
      switch (look) {
        case "Silver":
          R = G = B = L;
          break;
        case "Instant film":
          R = r * 0.84 + 36;
          G = g * 0.82 + 28;
          B = b * 0.7 + 43;
          break;
        case "Cinema":
          R = r + 18 * lum - 9 * (1 - lum);
          G = g + 10 * (1 - lum);
          B = b + 19 * (1 - lum) - 9 * lum;
          break;
        case "Warm portrait":
          R = r * 1.05 + 6;
          G = g * 1.01 + 2;
          B = b * 0.95 + 2;
          break;
        case "Cool chrome":
          R = r * 0.92;
          G = g * 1.04;
          B = b * 1.1 + 5;
          break;
        case "Sepia":
          R = r * 0.393 + g * 0.769 + b * 0.189;
          G = r * 0.349 + g * 0.686 + b * 0.168;
          B = r * 0.272 + g * 0.534 + b * 0.131;
          break;
        case "Duotone":
          R = 29 + L * 0.85;
          G = 18 + L * 0.69;
          B = 66 + L * 0.42;
          break;
        case "Solarize":
          R = r > 127 ? 255 - r : r;
          G = g > 127 ? 255 - g : g;
          B = b > 127 ? 255 - b : b;
          break;
        case "Poster":
          R = Math.round(r / 51) * 51;
          G = Math.round(g / 51) * 51;
          B = Math.round(b / 51) * 51;
          break;
        case "Pencil sketch": {
          const j = (y * w + Math.min(x + 1, w - 1)) * 4,
            k = (Math.min(y + 1, h - 1) * w + x) * 4;
          const gradient =
            Math.abs(copy[i] - copy[j]) + Math.abs(copy[i + 1] - copy[k + 1]);
          R = G = B = 248 - Math.min(235, gradient * 3.3);
          break;
        }
        case "Pixel mosaic": {
          const j =
            (Math.floor(y / step) * step * w + Math.floor(x / step) * step) * 4;
          R = copy[j];
          G = copy[j + 1];
          B = copy[j + 2];
          break;
        }
        case "Chromatic shift":
          R = copy[(y * w + Math.max(0, x - shift)) * 4];
          B = copy[(y * w + Math.min(w - 1, x + shift)) * 4 + 2];
          break;
      }
      const edge = vig
        ? Math.max(0, ((x + 0.5) / w - 0.5) ** 2 + ((y + 0.5) / h - 0.5) ** 2) *
          2 *
          vig
        : 0;
      let n = 0;
      if (grain) {
        const hash = Math.imul(
          ((x + 1) * 374761393) ^ ((y + 1) * 668265263),
          1274126177,
        );
        n = ((hash >>> 0) / 4294967296 - 0.5) * grain;
      }
      const gain = (1 - fade) * (1 - edge),
        bias = 96 * fade * (1 - edge) + n;
      a[i] = (r + (R - r) * strength) * gain + bias;
      a[i + 1] = (g + (G - g) * strength) * gain + bias;
      a[i + 2] = (b + (B - b) * strength) * gain + bias;
    }
  return image;
}
