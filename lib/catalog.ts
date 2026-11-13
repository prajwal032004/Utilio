import { measures, type Unit } from "./measures";
import {
  operations,
  operationGroups,
  slugify,
  numeric,
  format,
  type Field,
} from "./operations";

export interface Category {
  slug: string;
  name: string;
  description: string;
}
export interface Tool {
  slug: string;
  name: string;
  category: string;
  description: string;
  keywords: string[];
  example: string;
  instructions: string;
  faq: { question: string; answer: string };
  processingMode: "local";
  icon: "scale" | "calculator" | "type";
  component: "Utility";
  status: "implemented";
}
export interface ToolSpec {
  fields: Field[];
  calculate: (values: string[]) => string;
  expected: string;
  precision?: string;
  outputUnit?: string;
  inverse?: string;
}
export const categories: Category[] = [
  ...measures.map(({ name, context }) => ({
    slug: slugify(name),
    name,
    description: context,
  })),
  ...Array.from(operationGroups, ([name, description]) => ({
    slug: slugify(name),
    name,
    description,
  })),
];
export const tools: Tool[] = [];
const specs = new Map<string, ToolSpec>();
const lookup = new Map<string, Tool>();
function register(
  tool: Omit<Tool, "processingMode" | "component" | "status">,
  spec: ToolSpec,
) {
  if (lookup.has(tool.slug)) throw Error("Duplicate tool slug " + tool.slug);
  const published: Tool = {
    ...tool,
    processingMode: "local",
    component: "Utility",
    status: "implemented",
  };
  lookup.set(tool.slug, published);
  specs.set(tool.slug, spec);
  tools.push(published);
}
for (const op of operations) {
  const example =
    op.fields.map((f) => f.label + " = " + f.initial).join(", ") +
    " → " +
    op.expected;
  register(
    {
      slug: op.slug,
      name: op.name,
      category: op.category,
      description: op.description,
      example,
      keywords: op.name.toLowerCase().split(/\W+/),
      instructions:
        "Enter " +
        op.fields.map((f) => f.label.toLowerCase()).join(", then ") +
        ". Review the result or copy it to your clipboard.",
      faq: { question: "What can I try in " + op.name + "?", answer: example },
      icon: op.fields.some((f) => f.kind === "multiline")
        ? "type"
        : "calculator",
    },
    { fields: op.fields, calculate: op.run, expected: op.expected },
  );
}
function convert(value: number, src: Unit, dst: Unit) {
  const slope = src.factor / dst.factor;
  const offset = ((src.offset ?? 0) - (dst.offset ?? 0)) / dst.factor;
  return value * slope + offset;
}
for (const measure of measures) {
  const category = slugify(measure.name);
  const pairs = new Map<string, string>();
  for (const src of measure.units)
    for (const dst of measure.units) {
      if (src === dst) continue;
      const name = src.name + " to " + dst.name;
      const base = slugify(name);
      const slug = lookup.has(base) ? category + "-" + base : base;
      const initial = measure.name === "Temperature" ? "20" : "1";
      const expected = format(convert(Number(initial), src, dst));
      const description =
        "Convert " +
        src.name.toLowerCase() +
        " to " +
        dst.name.toLowerCase() +
        ". " +
        measure.context;
      register(
        {
          slug,
          name,
          category,
          description,
          keywords: [
            src.name,
            dst.name,
            src.symbol,
            dst.symbol,
            measure.name,
            "unit converter",
          ],
          example:
            initial + " " + src.symbol + " = " + expected + " " + dst.symbol,
          instructions:
            "Enter your value in " +
            src.name.toLowerCase() +
            " (" +
            src.symbol +
            "). Read or copy the converted result in " +
            dst.name.toLowerCase() +
            " (" +
            dst.symbol +
            ").",
          faq: {
            question:
              "How many " +
              dst.name.toLowerCase() +
              " equal " +
              initial +
              " " +
              src.symbol +
              "?",
            answer:
              initial +
              " " +
              src.symbol +
              " converts to approximately " +
              expected +
              " " +
              dst.symbol +
              ". Displayed values use up to 12 significant digits.",
          },
          icon: "scale",
        },
        {
          fields: [
            {
              label:
                "Amount in " + src.name.toLowerCase() + " (" + src.symbol + ")",
              initial,
              kind: "number",
            },
          ],
          calculate: ([s]) => {
            const n = numeric(s);
            if (
              measure.name === "Temperature" &&
              n * src.factor + (src.offset ?? 0) < -1e-10
            )
              throw Error("Enter a temperature at or above absolute zero.");
            return format(convert(n, src, dst));
          },
          expected,
          outputUnit: dst.symbol,
          precision: "Up to 12 significant digits",
        },
      );
      pairs.set(src.name + "|" + dst.name, slug);
    }
  for (const src of measure.units)
    for (const dst of measure.units) {
      const slug = pairs.get(src.name + "|" + dst.name);
      if (slug) specs.get(slug)!.inverse = pairs.get(dst.name + "|" + src.name);
    }
}
export const toolBySlug = (slug: string) => lookup.get(slug);
export const specBySlug = (slug: string) => specs.get(slug);
export function runUtility(slug: string, values: string[]) {
  const spec = specs.get(slug);
  if (!spec) throw Error("This tool is unavailable.");
  if (values.length !== spec.fields.length) throw Error("Complete each input.");
  if (values.some((s) => s.length > 250000))
    throw Error("Use up to 250,000 characters per input.");
  return spec.calculate(values);
}
