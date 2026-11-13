import fs from "node:fs";
fs.mkdirSync("public/art", { recursive: true });
const svg = (name, w, h, body) =>
  fs.writeFileSync(
    "public/art/" + name + ".svg",
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      w +
      '" height="' +
      h +
      '" viewBox="0 0 ' +
      w +
      " " +
      h +
      '">' +
      body +
      "</svg>",
  );
// A tilted toroidal ribbon. Draw distant curves first to preserve its silhouette.
const paths = [];
for (let i = 0; i < 156; i++) {
  const t = (i / 156) * Math.PI * 2;
  const points = [];
  for (let j = 0; j <= 100; j++) {
    const p = (j / 100) * Math.PI * 2,
      phase = t * 2 + 0.6;
    const a = 53 * Math.cos(p),
      b = 24 * Math.sin(p);
    const radial = 122 + a * Math.cos(phase) - b * Math.sin(phase);
    const z = a * Math.sin(phase) + b * Math.cos(phase);
    const x = radial * Math.cos(t),
      y = radial * Math.sin(t);
    const px = x * 1.15 + y * 0.36,
      py = y * 0.67 - z * 0.86 - x * 0.38;
    points.push((245 + px).toFixed(2) + "," + (139 + py).toFixed(2));
  }
  const light = (1 + Math.cos(t + 1.8)) / 2;
  paths.push({
    z: Math.sin(t),
    str:
      '<polygon points="' +
      points.join(" ") +
      '" fill="#352472" stroke="rgb(' +
      Math.round(112 + 130 * light) +
      "," +
      Math.round(75 + 134 * light) +
      "," +
      Math.round(194 + 61 * light) +
      ')" stroke-width="1.55"/>',
  });
}
svg(
  "ribbon",
  490,
  284,
  paths
    .sort((a, b) => a.z - b.z)
    .map((p) => p.str)
    .join(""),
);
svg(
  "pdf",
  200,
  142,
  `<defs><linearGradient id="p" x2=".7" y2="1"><stop stop-color="#fff8ff"/><stop offset="1" stop-color="#d7ccfa"/></linearGradient></defs><g stroke="#a28bdb" stroke-linejoin="round"><g transform="translate(14 5) rotate(17 110 66)"><rect x="79" y="17" width="71" height="95" rx="4" fill="#bda7ec"/></g><g transform="rotate(5 108 75)"><rect x="68" y="22" width="71" height="94" rx="4" fill="#e1d3fb"/></g><g transform="rotate(-13 86 65)"><path d="M58 20h45l18 18v76H58q-4 0-4-4V24q0-4 4-4Z" fill="url(#p)"/><path d="M103 20v18h18" fill="#d1b9f1"/><path d="M66 76h43m-43 7h39m-39 7h28" opacity=".8"/><rect x="43" y="46" width="47" height="22" rx="4" fill="#7452bb" stroke="none"/><text x="51" y="62" fill="white" stroke="none" font-family="Arial" font-weight="700" font-size="14">PDF</text></g></g>`,
);
svg(
  "image",
  200,
  142,
  `<defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#a3d7d0"/><stop offset="1" stop-color="#f6edc9"/></linearGradient></defs><g transform="rotate(13 106 70)"><rect x="61" y="25" width="99" height="79" rx="5" fill="#b4d2c2" stroke="#80a99b"/></g><g transform="rotate(-11 104 72)"><rect x="44" y="32" width="107" height="81" rx="5" fill="#fbf8e7" stroke="#86afa0"/><rect x="50" y="38" width="95" height="65" rx="2" fill="url(#s)"/><circle cx="122" cy="54" r="9" fill="#fff4bf"/><path d="m50 86 22-19 23 17 20-18 30 24v13H50" fill="#76aaa1"/><path d="m50 97 35-18 21 10 22-11 17 6v19H50" fill="#467d78"/></g>`,
);
