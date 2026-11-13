export function keyMask(bytes, key, tolerance, softness) {
  const mask = new Uint8ClampedArray(bytes.length / 4),
    limit = tolerance * 4.4167,
    falloff = Math.max(1, softness * 4.4167);
  const r = parseInt(key.slice(1, 3), 16),
    g = parseInt(key.slice(3, 5), 16),
    b = parseInt(key.slice(5, 7), 16);
  for (let i = 0, j = 0; i < bytes.length; i += 4, j++) {
    const dr = bytes[i] - r,
      dg = bytes[i + 1] - g,
      db = bytes[i + 2] - b;
    const t = Math.max(
      0,
      Math.min(1, (Math.sqrt(dr * dr + dg * dg + db * db) - limit) / falloff),
    );
    mask[j] = Math.round(255 * t * t * (3 - 2 * t));
  }
  return mask;
}
