import { connection } from "next/server";
import { getQuota, hasKey } from "@/lib/server/serpapi";

export async function GET() {
  await connection();
  return Response.json({ quota: hasKey() ? await getQuota() : null });
}
