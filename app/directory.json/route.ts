import { tools } from "../../lib/registry";
export const dynamic = "force-static";
export function GET() {
  return Response.json(
    tools.map(({ name, description, category, slug }) => ({
      name,
      description,
      category,
      slug,
    })),
  );
}
