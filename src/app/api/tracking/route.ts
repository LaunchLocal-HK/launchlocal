import { results } from "@/features/tracking/sample";
export function GET() {
  return Response.json(results);
}
