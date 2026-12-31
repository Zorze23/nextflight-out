import { cookies } from "next/headers";
import { COOKIE, makeSession, passwordMatches, SESSION_SECONDS } from "@/lib/server/auth";
import { countUp } from "@/lib/server/cache";
import { bad, readJson } from "@/lib/server/validate";

export async function POST(request: Request) {
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  if ((await countUp(`login:${ip}`, 15 * 60)) > 10) return bad("Too many tries. Wait 15 minutes.", 429);
  const { password } = await readJson(request);
  if (typeof password !== "string" || !passwordMatches(password)) return bad("That password isn't right.", 401);
  (await cookies()).set(COOKIE, makeSession(), {
    httpOnly: true, sameSite: "lax", secure: new URL(request.url).protocol === "https:" || !!process.env.VERCEL,
    maxAge: SESSION_SECONDS, path: "/",
  });
  return Response.json({ ok: true });
}
