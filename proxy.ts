import { NextResponse, type NextRequest } from "next/server";
import { access, COOKIE } from "@/lib/server/auth";

// Runs before every page and API request, so nothing is reachable without the password.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const state = access(request.cookies.get(COOKIE)?.value);
  if (state === "setup") {
    return new NextResponse("This site needs a password. Add SITE_PASSWORD to its settings and redeploy.", { status: 503 });
  }
  if (state === "ok" || pathname === "/login" || pathname === "/api/login") return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = { matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico).*)"] };
