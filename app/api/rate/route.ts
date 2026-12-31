import { connection } from "next/server";
import { usdToCad } from "@/lib/server/fx";

export async function GET() {
  await connection();
  return Response.json({ rate: await usdToCad() });
}
