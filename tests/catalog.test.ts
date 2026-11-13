import { strict as assert } from "node:assert";
import {
  categories,
  tools,
  specBySlug,
  runUtility,
  toolBySlug,
} from "../lib/catalog";

assert.ok(categories.length >= 120);
assert.ok(tools.length >= 1000);
assert.equal(new Set(categories.map((c) => c.slug)).size, categories.length);
assert.equal(new Set(tools.map((t) => t.slug)).size, tools.length);
const owners = new Set(categories.map((c) => c.slug));
const used = new Set<string>();
let reversible = 0;
for (const tool of tools) {
  assert.ok(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tool.slug), tool.slug);
  assert.ok(owners.has(tool.category), tool.category);
  used.add(tool.category);
  const spec = specBySlug(tool.slug)!;
  assert.ok(spec.fields.length > 0);
  assert.equal(
    runUtility(
      tool.slug,
      spec.fields.map((f) => f.initial),
    ),
    spec.expected,
    tool.slug,
  );
  assert.throws(() => runUtility(tool.slug, []));
  if (!spec.inverse) continue;
  reversible++;
  const inverse = specBySlug(spec.inverse)!;
  assert.equal(inverse.inverse, tool.slug);
  const value = 321.45;
  const out = runUtility(tool.slug, [String(value)]);
  assert.ok(
    Math.abs(Number(runUtility(spec.inverse, [out])) - value) < value * 1e-8,
    tool.slug,
  );
  assert.throws(() => runUtility(tool.slug, [""]), tool.slug);
  assert.throws(() => runUtility(tool.slug, ["NaN"]), tool.slug);
  assert.throws(() => runUtility(tool.slug, ["0x100"]), tool.slug);
}
assert.deepEqual(used, owners);
const goldens: [string, string[], string][] = [
  ["inches-to-centimeters", ["1"], "2.54"],
  ["pounds-to-kilograms", ["1"], "0.45359237"],
  ["miles-to-feet", ["1"], "5280"],
  ["hectares-to-square-meters", ["1"], "10000"],
  ["celsius-to-fahrenheit", ["-40"], "-40"],
  ["kelvin-to-celsius", ["0"], "-273.15"],
  ["miles-per-hour-to-kilometers-per-hour", ["50"], "80.4672"],
  ["gibibytes-to-bytes", ["1"], "1073741824"],
  ["kilowatt-hours-to-joules", ["1"], "3600000"],
  ["days-between-dates", ["2000-02-28", "2000-03-01"], "2"],
  [
    "json-formatter",
    ['{"a":9007199254740993,"a":[1,{"x":" a  :  b "},null]}'],
    '{\n  "a": 9007199254740993,\n  "a": [\n    1,\n    {\n      "x": " a  :  b "\n    },\n    null\n  ]\n}',
  ],
  ["decimal-to-hexadecimal", ["9007199254740993"], "20000000000001"],
  ["base64-decoder", ["8J+MjQ=="], "🌍"],
  ["hex-to-rgb", ["#fff"], "rgb(255, 255, 255)"],
  ["grapheme-count", ["e\u0301"], "1"],
  ["combination-calculator", ["52", "5"], "2598960"],
  ["population-standard-deviation", ["8"], "0"],
];
for (const [slug, input, expected] of goldens)
  assert.equal(runUtility(slug, input), expected, slug);
for (const [slug, input] of [
  ["json-formatter", ["{bad}"]],
  ["hex-to-rgb", ["ff"]],
  ["percentage-change", ["0", "1"]],
  ["base64-decoder", ["/w=="]],
  ["celsius-to-kelvin", ["-280"]],
  ["days-between-dates", ["2023-02-29", "2023-03-01"]],
  ["discount-calculator", ["100", "101"]],
  ["rgb-to-hex", ["256", "0", "0"]],
  ["binary-to-decimal", ["123"]],
  ["word-counter", ["a".repeat(250001)]],
] as [string, string[]][])
  assert.throws(() => runUtility(slug, input), slug);
assert.equal(toolBySlug("missing"), undefined);
console.log(
  categories.length +
    " categories, " +
    tools.length +
    " tools, " +
    reversible +
    " reversible conversions: all examples, inverses, goldens and input-validation checks passed.",
);
