import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "nfo_session";
export const SESSION_SECONDS = 60 * 60 * 24 * 30;

// Pasting into a settings page often adds a stray space or line break, so trim it.
const sitePassword = () => process.env.SITE_PASSWORD?.trim();

const sign = (expires: string, password: string) =>
  createHmac("sha256", password).update(`nextflight-out:${expires}`).digest("hex");

const same = (a: string, b: string) => {
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(a), hash(b));
};

export function passwordMatches(attempt: string): boolean {
  const password = sitePassword();
  return !!password && same(attempt.trim(), password);
}

export function makeSession(): string {
  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  return `${expires}.${sign(expires, sitePassword()!)}`;
}

/**
 * ok: let them in. login: ask for the password.
 * setup: a live key is online with no password, so stay closed rather than let strangers use it up.
 */
export function access(cookie: string | undefined): "ok" | "login" | "setup" {
  const password = sitePassword();
  if (!password) {
    return process.env.SERPAPI_API_KEY?.trim() && process.env.NODE_ENV === "production" ? "setup" : "ok";
  }
  const [expires, signature] = (cookie ?? "").split(".");
  if (!expires || !signature || !(Number(expires) > Date.now())) return "login";
  return same(signature, sign(expires, password)) ? "ok" : "login";
}
