export interface Field {
  label: string;
  initial: string;
  kind?: "text" | "number" | "multiline";
}
export interface Operation {
  slug: string;
  name: string;
  category: string;
  description: string;
  fields: Field[];
  run: (values: string[]) => string;
  expected: string;
}
export const operationGroups = new Map<string, string>();
export const operations: Operation[] = [];
export function slugify(s: string) {
  return s
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
export function numeric(raw: string) {
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim()))
    throw Error("Enter a finite decimal number.");
  const n = Number(raw);
  if (!Number.isFinite(n))
    throw Error("This number is outside the supported range.");
  return n;
}
export function format(n: number) {
  if (!Number.isFinite(n))
    throw Error("This input produces an undefined or out-of-range result.");
  return String(Number(n.toPrecision(12)));
}
function group(name: string, description: string) {
  operationGroups.set(name, description);
  return (
    nameOfTool: string,
    description: string,
    fields: Field[],
    run: Operation["run"],
    expected: string,
  ) => {
    operations.push({
      slug: slugify(nameOfTool),
      name: nameOfTool,
      category: slugify(name),
      description,
      fields,
      run,
      expected,
    });
  };
}
const field = (
  label: string,
  initial: string,
  kind: Field["kind"] = "number",
): Field => ({ label, initial, kind });
const area = group(
  "Plane geometry",
  "Calculate dimensions and areas of two-dimensional shapes.",
);
area(
  "Circle area",
  "Calculate the area enclosed by a circle from its radius.",
  [field("Radius", "3")],
  ([r]) => format(Math.PI * positive(r) ** 2),
  "28.2743338823",
);
area(
  "Triangle area",
  "Find triangle area using its base and perpendicular height.",
  [field("Base", "8"), field("Height", "5")],
  ([b, h]) => format((positive(b) * positive(h)) / 2),
  "20",
);
const solid = group(
  "Solid geometry",
  "Find volumes from the dimensions of common solids.",
);
solid(
  "Cylinder volume",
  "Find the volume from a circular radius and perpendicular height.",
  [field("Radius", "2"), field("Height", "5")],
  ([r, h]) => format(Math.PI * positive(r) ** 2 * positive(h)),
  "62.8318530718",
);
solid(
  "Sphere volume",
  "Calculate the volume enclosed by a sphere.",
  [field("Radius", "3")],
  ([r]) => format((4 / 3) * Math.PI * positive(r) ** 3),
  "113.097335529",
);
function positive(raw: string) {
  const n = numeric(raw);
  if (n <= 0) throw Error("Enter a value greater than zero.");
  return n;
}
function nonnegative(raw: string) {
  const n = numeric(raw);
  if (n < 0) throw Error("Enter zero or a positive value.");
  return n;
}
const pc = group(
  "Percentages",
  "Work with proportions, relative changes and percentage shares.",
);
pc(
  "Percentage change",
  "Compare a new value to a positive starting value.",
  [field("Original value", "80"), field("New value", "100")],
  ([a, b]) => format((100 * (numeric(b) - positive(a))) / positive(a)) + "%",
  "25%",
);
pc(
  "Percentage of a number",
  "Calculate a given percentage of a quantity.",
  [field("Percentage", "12"), field("Quantity", "250")],
  ([a, b]) => format((numeric(a) * numeric(b)) / 100),
  "30",
);
const discount = group(
  "Shopping",
  "Compare unit prices and calculate promotional discounts.",
);
discount(
  "Discount calculator",
  "Find the final price after a percentage discount.",
  [field("Original price", "80"), field("Discount (%)", "15")],
  ([p, d]) => {
    const rate = nonnegative(d);
    if (rate > 100) throw Error("Enter a discount from 0 to 100.");
    return format(nonnegative(p) * (1 - rate / 100));
  },
  "68",
);
discount(
  "Unit price",
  "Find the price per unit from pack price and quantity.",
  [field("Pack price", "7.5"), field("Quantity", "6")],
  ([p, q]) => format(nonnegative(p) / positive(q)),
  "1.25",
);
const profit = group(
  "Business margins",
  "Compare gross margin and markup from prices and costs.",
);
profit(
  "Gross margin",
  "Find gross profit as a percentage of selling price.",
  [field("Selling price", "100"), field("Cost", "60")],
  ([p, c]) => format((1 - nonnegative(c) / positive(p)) * 100) + "%",
  "40%",
);
profit(
  "Price markup",
  "Find the markup on cost at a given selling price.",
  [field("Selling price", "100"), field("Cost", "80")],
  ([p, c]) => format((nonnegative(p) / positive(c) - 1) * 100) + "%",
  "25%",
);
const interest = group(
  "Interest calculations",
  "Model fixed interest over a specified term.",
);
interest(
  "Simple interest",
  "Estimate interest with a constant annual rate and no compounding.",
  [
    field("Principal", "1000"),
    field("Annual rate (%)", "5"),
    field("Years", "3"),
  ],
  ([p, r, t]) => format(((nonnegative(p) * numeric(r)) / 100) * nonnegative(t)),
  "150",
);
interest(
  "Annual compound balance",
  "Calculate the future balance with annual compounding and no contributions.",
  [
    field("Principal", "1000"),
    field("Annual rate (%)", "5"),
    field("Whole years", "2"),
  ],
  ([p, r, t]) => format(nonnegative(p) * (1 + numeric(r) / 100) ** integer(t)),
  "1102.5",
);
const algebra = group(
  "Algebra",
  "Solve common equations using supplied coefficients.",
);
algebra(
  "Linear equation solver",
  "Solve ax + b = 0 for x, with a nonzero coefficient.",
  [field("Coefficient a", "3"), field("Constant b", "-12")],
  ([a, b]) => format(-numeric(b) / numeric(a)),
  "4",
);
algebra(
  "Arithmetic sequence",
  "Find a term of an arithmetic sequence from its first term and step.",
  [field("First term", "3"), field("Step", "4"), field("Term number", "5")],
  ([a, d, n]) => format(numeric(a) + (integer(n, 1) - 1) * numeric(d)),
  "19",
);
const trig = group(
  "Trigonometry",
  "Solve common angle and right-triangle calculations.",
);
trig(
  "Hypotenuse calculator",
  "Find the hypotenuse from two perpendicular side lengths.",
  [field("First leg", "3"), field("Second leg", "4")],
  ([a, b]) => format(Math.hypot(positive(a), positive(b))),
  "5",
);
trig(
  "Right triangle angle",
  "Find an acute angle in degrees using its opposite and adjacent sides.",
  [field("Opposite", "1"), field("Adjacent", "1")],
  ([a, b]) =>
    format((Math.atan2(positive(a), positive(b)) * 180) / Math.PI) + "°",
  "45°",
);
const coordinate = group(
  "Coordinate geometry",
  "Find distances and points on a Cartesian plane.",
);
const points = [
  field("Start x", "0"),
  field("Start y", "0"),
  field("End x", "6"),
  field("End y", "8"),
];
coordinate(
  "Distance between points",
  "Measure the Euclidean distance between two coordinates.",
  points,
  ([x, y, u, v]) =>
    format(Math.hypot(numeric(u) - numeric(x), numeric(v) - numeric(y))),
  "10",
);
coordinate(
  "Midpoint calculator",
  "Find the midpoint of a line segment.",
  points,
  ([x, y, u, v]) =>
    "(" +
    format((numeric(x) + numeric(u)) / 2) +
    ", " +
    format((numeric(y) + numeric(v)) / 2) +
    ")",
  "(3, 4)",
);
function integer(str: string, min = 0, max = 1e9) {
  const n = numeric(str);
  if (!Number.isSafeInteger(n) || n < min || n > max)
    throw Error("Enter a whole number from " + min + " to " + max + ".");
  return n;
}
const arithmetic = group(
  "Number theory",
  "Explore whole-number factors and multiples.",
);
function gcd(a: number, b: number): number {
  while (b) {
    const rem = a % b;
    a = b;
    b = rem;
  }
  return a;
}
arithmetic(
  "Greatest common divisor",
  "Find the largest positive integer dividing both numbers.",
  [field("First integer", "36"), field("Second integer", "54")],
  ([a, b]) => String(gcd(integer(a, 1), integer(b, 1))),
  "18",
);
arithmetic(
  "Least common multiple",
  "Find the smallest positive multiple shared by two integers.",
  [field("First integer", "8"), field("Second integer", "12")],
  ([a, b]) => {
    const x = BigInt(integer(a, 1)),
      y = BigInt(integer(b, 1));
    return String((x * y) / BigInt(gcd(Number(x), Number(y))));
  },
  "24",
);
const stats = group(
  "Descriptive statistics",
  "Summarize a numerical sample using central tendency and spread.",
);
const list = [
  field(
    "Numbers, separated by commas or whitespace",
    "2, 4, 4, 6",
    "multiline",
  ),
];
function numbers(s: string) {
  return s
    .trim()
    .split(/[\s,]+/)
    .map(numeric);
}
stats(
  "Arithmetic mean",
  "Calculate the equally weighted mean of a list.",
  list,
  ([s]) => {
    const a = numbers(s);
    return format(a.reduce((x, y) => x + y, 0) / a.length);
  },
  "4",
);
stats(
  "Median calculator",
  "Find the middle value of a sorted numerical sample.",
  list,
  ([s]) => {
    const a = numbers(s).sort((x, y) => x - y),
      i = Math.floor(a.length / 2);
    return format(a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2);
  },
  "4",
);
stats(
  "Population standard deviation",
  "Measure the spread of a full population around its mean.",
  list,
  ([s]) => {
    const a = numbers(s),
      m = a.reduce((x, y) => x + y, 0) / a.length;
    return format(
      Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length),
    );
  },
  "1.41421356237",
);
const counting = group(
  "Combinatorics",
  "Count selections and arrangements of distinct items.",
);
for (const ordered of [false, true])
  counting(
    ordered ? "Permutation calculator" : "Combination calculator",
    ordered
      ? "Count ordered selections without repetition."
      : "Count unordered selections without repetition.",
    [field("Total items", "5"), field("Selected items", "2")],
    ([n, r]) => {
      const total = integer(n, 0, 1000),
        selected = integer(r, 0, total);
      let count = 1n;
      for (let i = 0; i < selected; i++) {
        count *= BigInt(total - i);
        if (!ordered) count /= BigInt(i + 1);
      }
      return count.toString();
    },
    ordered ? "20" : "10",
  );
const radix = group(
  "Number bases",
  "Convert whole numbers exactly between positional numeral systems.",
);
const bases: [string, number][] = [
  ["Binary", 2],
  ["Octal", 8],
  ["Decimal", 10],
  ["Hexadecimal", 16],
  ["Base 36", 36],
];
for (const [a, src] of bases)
  for (const [b, dst] of bases)
    if (src !== dst) {
      radix(
        a + " to " + b,
        "Convert a signed whole number from " +
          a.toLowerCase() +
          " to " +
          b.toLowerCase() +
          " notation.",
        [field(a + " integer", (42).toString(src), "text")],
        ([s]) => {
          const raw = s.trim().toLowerCase(),
            sign = raw.startsWith("-") ? -1n : 1n,
            digits = raw.replace(/^[+-]/, "");
          if (!digits || digits.length > 4096)
            throw Error("Enter between 1 and 4,096 digits.");
          let n = 0n;
          for (const digit of digits) {
            const d = "0123456789abcdefghijklmnopqrstuvwxyz".indexOf(digit);
            if (d < 0 || d >= src)
              throw Error("Invalid digit for base " + src + ".");
            n = n * BigInt(src) + BigInt(d);
          }
          return (n * sign).toString(dst).toUpperCase();
        },
        (42).toString(dst).toUpperCase(),
      );
    }
const pace = group(
  "Travel planning",
  "Calculate travel time and distance at steady speeds.",
);
pace(
  "Travel time",
  "Estimate travel time in hours from kilometers and a constant speed.",
  [field("Distance (km)", "180"), field("Speed (km/h)", "60")],
  ([d, v]) => format(nonnegative(d) / positive(v)) + " h",
  "3 h",
);
pace(
  "Trip distance",
  "Estimate kilometers covered at an average speed for a duration.",
  [field("Speed (km/h)", "60"), field("Time (hours)", "2.5")],
  ([v, t]) => format(nonnegative(v) * nonnegative(t)) + " km",
  "150 km",
);
const electronics = group(
  "DC circuits",
  "Calculate DC circuit relationships for resistive loads.",
);
electronics(
  "Ohm law current",
  "Find DC current from voltage and resistance.",
  [field("Voltage (V)", "12"), field("Resistance (Ω)", "6")],
  ([v, r]) => format(numeric(v) / positive(r)) + " A",
  "2 A",
);
electronics(
  "Resistive power",
  "Calculate heat dissipation of a resistor at constant current.",
  [field("Current (A)", "2"), field("Resistance (Ω)", "6")],
  ([i, r]) => format(numeric(i) ** 2 * positive(r)) + " W",
  "24 W",
);
const ratios = group(
  "Screen dimensions",
  "Work with screen proportions and pixel dimensions.",
);
ratios(
  "Aspect ratio",
  "Reduce a width and height to their simplest integer ratio.",
  [field("Width", "1920"), field("Height", "1080")],
  ([w, h]) => {
    const x = integer(w, 1),
      y = integer(h, 1),
      d = gcd(x, y);
    return x / d + ":" + y / d;
  },
  "16:9",
);
ratios(
  "Proportional height",
  "Calculate a rounded pixel height preserving the source aspect ratio.",
  [
    field("Source width", "1920"),
    field("Source height", "1080"),
    field("Target width", "640"),
  ],
  ([w, h, t]) => Math.round((positive(h) / positive(w)) * positive(t)) + " px",
  "360 px",
);
const photo = group(
  "Photography",
  "Calculate print dimensions from image resolution.",
);
photo(
  "Print width from pixels",
  "Find print width in inches at a selected pixel density.",
  [field("Image width (px)", "3000"), field("Density (ppi)", "300")],
  ([w, d]) => format(integer(w, 1) / positive(d)) + " in",
  "10 in",
);
photo(
  "Megapixel calculator",
  "Calculate megapixels from pixel dimensions.",
  [field("Width (px)", "4000"), field("Height (px)", "3000")],
  ([w, h]) => format((integer(w, 1) * integer(h, 1)) / 1e6) + " MP",
  "12 MP",
);
const productivity = group(
  "Project planning",
  "Estimate effort and delivery capacity.",
);
productivity(
  "Person hours",
  "Calculate total work hours from people, days and hours per day.",
  [field("People", "4"), field("Days", "5"), field("Hours per day", "6")],
  ([a, b, c]) => format(integer(a, 1) * nonnegative(b) * nonnegative(c)) + " h",
  "120 h",
);
productivity(
  "Workday estimate",
  "Estimate the fractional days needed for a given workload.",
  [field("Remaining hours", "60"), field("Hours per day", "7.5")],
  ([a, b]) => format(nonnegative(a) / positive(b)) + " days",
  "8 days",
);
const calendar = group(
  "Calendar dates",
  "Calculate day differences using the UTC Gregorian calendar.",
);
function date(s: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(s)) throw Error("Enter a date as YYYY-MM-DD.");
  const d = new Date(s + "T00:00:00Z");
  if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== s)
    throw Error("Enter a valid calendar date.");
  return d;
}
calendar(
  "Days between dates",
  "Count elapsed whole days from a start date to an end date.",
  [
    field("Start date", "2024-02-28", "text"),
    field("End date", "2024-03-01", "text"),
  ],
  ([a, b]) => String((+date(b) - +date(a)) / 86400000),
  "2",
);
calendar(
  "Add days to date",
  "Shift a calendar date by a signed number of days.",
  [field("Starting date", "2024-02-28", "text"), field("Days to add", "2")],
  ([s, n]) =>
    new Date(+date(s) + integer(n, -1000000, 1000000) * 86400000)
      .toISOString()
      .split("T")[0],
  "2024-03-01",
);
const timestamps = group(
  "Timestamps",
  "Translate UTC timestamps between machine and human-readable formats.",
);
timestamps(
  "Unix seconds to ISO",
  "Convert whole Unix seconds into an ISO 8601 timestamp in UTC.",
  [field("Unix seconds", "0")],
  ([s]) => new Date(integer(s, -8.64e12, 8.64e12) * 1000).toISOString(),
  "1970-01-01T00:00:00.000Z",
);
timestamps(
  "UTC date to Unix seconds",
  "Get the Unix timestamp at the beginning of a UTC calendar day.",
  [field("UTC date", "1970-01-02", "text")],
  ([s]) => String(+date(s) / 1000),
  "86400",
);
const bill = group("Shared expenses", "Split a total and account for tips.");
bill(
  "Split bill",
  "Calculate an equal per-person share before rounding.",
  [field("Total", "90"), field("People", "4")],
  ([s, n]) => format(nonnegative(s) / integer(n, 1)),
  "22.5",
);
bill(
  "Tip amount",
  "Calculate the gratuity for a bill at a chosen percentage.",
  [field("Bill", "72"), field("Tip (%)", "15")],
  ([s, t]) => format((nonnegative(s) * nonnegative(t)) / 100),
  "10.8",
);
const downloads = group(
  "Transfer planning",
  "Estimate transfer duration and data volume at constant network rates.",
);
downloads(
  "Download time",
  "Estimate transfer seconds from decimal megabytes and megabits per second.",
  [field("File size (MB)", "100"), field("Speed (Mb/s)", "20")],
  ([s, r]) => format((nonnegative(s) * 8) / positive(r)) + " s",
  "40 s",
);
downloads(
  "Data usage",
  "Estimate decimal megabytes transferred at a constant bitrate.",
  [field("Bitrate (Mb/s)", "8"), field("Minutes", "5")],
  ([r, t]) => format((nonnegative(r) * nonnegative(t) * 60) / 8) + " MB",
  "300 MB",
);
const writing = group(
  "Writing analysis",
  "Count the words, characters and bytes in your text.",
);
const sample = field("Text", "One small step.", "multiline");
writing(
  "Word counter",
  "Count words using your browser’s locale-aware word segmentation.",
  [sample],
  ([s]) => {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });
    let count = 0;
    for (const part of segmenter.segment(s)) if (part.isWordLike) count++;
    return String(count);
  },
  "3",
);
writing(
  "UTF-8 byte count",
  "Calculate the number of bytes a string occupies in UTF-8.",
  [field("Text", "café", "multiline")],
  ([s]) => String(new TextEncoder().encode(s).length),
  "5",
);
writing(
  "Grapheme count",
  "Count grapheme clusters, including combined emoji and accented characters.",
  [field("Text", "A👩‍💻", "multiline")],
  ([s]) =>
    String(
      Array.from(
        new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s),
      ).length,
    ),
  "2",
);
const casing = group(
  "Text casing",
  "Adjust text case while keeping punctuation and spacing.",
);
casing(
  "Uppercase text",
  "Convert all cased letters to uppercase.",
  [sample],
  ([s]) => s.toUpperCase(),
  "ONE SMALL STEP.",
);
casing(
  "Lowercase text",
  "Convert all cased letters to lowercase.",
  [sample],
  ([s]) => s.toLowerCase(),
  "one small step.",
);
const lines = group(
  "Line editing",
  "Transform line-oriented lists and plain text.",
);
lines(
  "Remove duplicate lines",
  "Keep the first occurrence of each exact line.",
  [field("Lines", "pear\napple\npear", "multiline")],
  ([s]) => Array.from(new Set(s.split(/\r\n|\n|\r/))).join("\n"),
  "pear\napple",
);
lines(
  "Sort lines",
  "Sort lines in ascending Unicode code-unit order.",
  [field("Lines", "pear\napple", "multiline")],
  ([s]) =>
    s
      .split(/\r\n|\n|\r/)
      .sort()
      .join("\n"),
  "apple\npear",
);
const cleanup = group(
  "Whitespace",
  "Clean spacing in pasted text and plain-text documents.",
);
cleanup(
  "Trim line endings",
  "Remove trailing spaces and tabs on each line.",
  [field("Text", "a  \nb\t", "multiline")],
  ([s]) => s.replace(/[ \t]+(?=\r?$)/gm, ""),
  "a\nb",
);
cleanup(
  "Collapse whitespace",
  "Replace consecutive whitespace with a single space.",
  [field("Text", "  one\n two    three ", "multiline")],
  ([s]) => s.trim().replace(/\s+/gu, " "),
  "one two three",
);
const ids = group(
  "Identifiers",
  "Create consistent ASCII names for paths and identifiers.",
);
ids(
  "Slug generator",
  "Create a lowercase URL slug from a Latin-script heading.",
  [field("Heading", "Café & Pastries", "text")],
  ([s]) => slugify(s),
  "cafe-pastries",
);
ids(
  "Snake case maker",
  "Create a lowercase underscore-separated identifier from words.",
  [field("Words", "Studio notes", "text")],
  ([s]) => slugify(s).replace(/-/g, "_"),
  "studio_notes",
);
const json = group(
  "JSON",
  "Validate, format and compact JSON data in your browser.",
);
json(
  "JSON formatter",
  "Validate JSON and format it with two spaces per indentation level.",
  [field("JSON", '{"ready":true}', "multiline")],
  ([s]) => jsonLayout(s, true),
  '{\n  "ready": true\n}',
);
json(
  "JSON minifier",
  "Remove whitespace outside strings while preserving number literals and keys.",
  [field("JSON", '{ "id": 9007199254740993 }', "multiline")],
  ([s]) => jsonLayout(s, false),
  '{"id":9007199254740993}',
);
// Preserve number spellings and duplicate keys. Parsing validates grammar before layout.
function jsonLayout(s: string, pretty: boolean) {
  JSON.parse(s);
  const tokens =
    s.match(/"(?:\\[\s\S]|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g) ?? [];
  if (!pretty) return tokens.join("");
  let output = "",
    depth = 0;
  const newline = () => "\n" + "  ".repeat(depth);
  for (let i = 0; i < tokens.length; i++) {
    if (output.length > 4000000)
      throw Error(
        "The formatted output exceeds 4 million characters. Use a smaller input.",
      );
    const token = tokens[i];
    if (token === "{" || token === "[") {
      output += token;
      depth++;
      if (depth > 150)
        throw Error("Formatting supports up to 150 levels of nesting.");
      if (tokens[i + 1] !== "}" && tokens[i + 1] !== "]") output += newline();
    } else if (token === "}" || token === "]") {
      depth--;
      if (tokens[i - 1] !== "{" && tokens[i - 1] !== "[") output += newline();
      output += token;
    } else if (token === ",") output += "," + newline();
    else if (token === ":") output += ": ";
    else output += token;
  }
  return output;
}
const base64 = group(
  "Base64",
  "Encode and decode UTF-8 text using standard Base64.",
);
base64(
  "Base64 encoder",
  "Encode UTF-8 text using the standard Base64 alphabet.",
  [field("Text", "café", "multiline")],
  ([s]) => {
    const bytes = new TextEncoder().encode(s);
    let raw = "";
    for (let i = 0; i < bytes.length; i += 8192)
      raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(raw);
  },
  "Y2Fmw6k=",
);
base64(
  "Base64 decoder",
  "Decode standard Base64 into UTF-8 text.",
  [field("Base64", "Y2Fmw6k=", "multiline")],
  ([s]) =>
    new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
    ),
  "café",
);
const url = group("URL components", "Encode or decode a single URL component.");
url(
  "URL component encoder",
  "Percent-encode text for a URL path or query component.",
  [field("Text", "ice cream", "multiline")],
  ([s]) => encodeURIComponent(s),
  "ice%20cream",
);
url(
  "URL component decoder",
  "Decode percent escapes in an individual URL component.",
  [field("Encoded component", "ice%20cream", "multiline")],
  ([s]) => decodeURIComponent(s),
  "ice cream",
);
const color = group(
  "Color values",
  "Translate RGB and hexadecimal web colors.",
);
color(
  "Hex to RGB",
  "Convert a three- or six-digit hexadecimal color into RGB channels.",
  [field("Hex color", "#7c3aed", "text")],
  ([s]) => {
    let h = s.trim().replace(/^#/, "");
    if (!/^(?:[\da-f]{3}|[\da-f]{6})$/i.test(h))
      throw Error("Enter 3 or 6 hexadecimal digits.");
    if (h.length === 3) h = Array.from(h, (c) => c + c).join("");
    return (
      "rgb(" +
      [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(", ") +
      ")"
    );
  },
  "rgb(124, 58, 237)",
);
color(
  "RGB to hex",
  "Convert three 8-bit color channels into a six-digit CSS hex color.",
  [field("Red", "124"), field("Green", "58"), field("Blue", "237")],
  (v) =>
    "#" +
    v.map((s) => integer(s, 0, 255).toString(16).padStart(2, "0")).join(""),
  "#7c3aed",
);
const html = group(
  "HTML text",
  "Safely encode text as character references for HTML text nodes.",
);
html(
  "HTML escape",
  "Encode ampersands, angle brackets and quotes for HTML.",
  [field("Text", '<a href="x">', "multiline")],
  ([s]) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;"),
  "&lt;a href=&quot;x&quot;&gt;",
);
const unicode = group("Unicode", "Inspect and normalize Unicode text.");
unicode(
  "Unicode code points",
  "List the Unicode scalar value of each character.",
  [field("Text", "A🌍", "multiline")],
  ([s]) =>
    Array.from(
      s,
      (c) =>
        "U+" + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0"),
    ).join(" "),
  "U+0041 U+1F30D",
);
unicode(
  "Unicode NFC normalizer",
  "Compose equivalent sequences into Unicode Normalization Form C.",
  [field("Text", "e\u0301", "multiline")],
  ([s]) => s.normalize("NFC"),
  "é",
);
const seo = group(
  "Search metadata",
  "Inspect simple metadata fields and URL elements for search pages.",
);
seo(
  "Canonical URL cleaner",
  "Remove query parameters and fragments from an absolute HTTP(S) URL.",
  [field("URL", "https://example.com/tools/?x=1#top", "text")],
  ([s]) => {
    const u = new URL(s);
    if (!["http:", "https:"].includes(u.protocol) || u.username || u.password)
      throw Error("Enter a public-format HTTP or HTTPS URL.");
    return u.origin + u.pathname;
  },
  "https://example.com/tools/",
);
const music = group(
  "Music theory",
  "Calculate pitch and rhythm using equal temperament and steady tempo.",
);
music(
  "MIDI note frequency",
  "Find equal-tempered pitch frequency with A4 tuned to 440 Hz.",
  [field("MIDI note (0–127)", "69")],
  ([s]) => format(440 * 2 ** ((integer(s, 0, 127) - 69) / 12)) + " Hz",
  "440 Hz",
);
music(
  "Beat duration",
  "Calculate milliseconds per beat at a constant tempo.",
  [field("Tempo (BPM)", "120")],
  ([s]) => format(60000 / positive(s)) + " ms",
  "500 ms",
);
const teach = group(
  "Grade calculations",
  "Calculate points-based percentages and weighted marks.",
);
teach(
  "Grade percentage",
  "Get the percentage earned from scored and possible points.",
  [field("Points earned", "42"), field("Possible points", "50")],
  ([a, b]) => format((nonnegative(a) / positive(b)) * 100) + "%",
  "84%",
);
const inventory = group(
  "Inventory planning",
  "Calculate simple inventory and replenishment quantities.",
);
inventory(
  "Reorder point",
  "Estimate reorder level from daily demand, lead time and safety stock.",
  [
    field("Daily units", "12"),
    field("Lead time (days)", "5"),
    field("Safety stock", "15"),
  ],
  ([a, b, c]) => format(nonnegative(a) * nonnegative(b) + nonnegative(c)),
  "75",
);
const ratios2 = group(
  "Recipe scaling",
  "Scale ingredient amounts to a different yield.",
);
ratios2(
  "Ingredient scaler",
  "Scale the amount of one ingredient to a different number of servings.",
  [
    field("Ingredient amount", "250"),
    field("Original servings", "4"),
    field("Target servings", "6"),
  ],
  ([a, b, c]) => format((nonnegative(a) * positive(c)) / positive(b)),
  "375",
);
const budget = group(
  "Budgeting",
  "Estimate spending capacity from fixed amounts.",
);
budget(
  "Daily spending budget",
  "Divide an available amount by the number of remaining days.",
  [field("Available amount", "420"), field("Remaining days", "14")],
  ([a, b]) => format(nonnegative(a) / integer(b, 1)),
  "30",
);
const paving = group(
  "Materials estimating",
  "Estimate counts for evenly sized tiles or panels.",
);
paving(
  "Tile quantity",
  "Estimate whole tiles from area, tile dimensions and extra allowance.",
  [
    field("Surface area (m²)", "10"),
    field("Tile length (cm)", "50"),
    field("Tile width (cm)", "50"),
    field("Extra (%)", "10"),
  ],
  ([a, b, c, d]) =>
    String(
      Math.ceil(
        (nonnegative(a) * (100 + nonnegative(d)) * 100) /
          (positive(b) * positive(c)),
      ),
    ),
  "44",
);
const compression = group(
  "File analysis",
  "Compare storage sizes before and after processing.",
);
compression(
  "File size reduction",
  "Calculate percentage saved from original and final byte counts.",
  [field("Original bytes", "800"), field("Final bytes", "600")],
  ([a, b]) => format((1 - nonnegative(b) / positive(a)) * 100) + "%",
  "25%",
);
