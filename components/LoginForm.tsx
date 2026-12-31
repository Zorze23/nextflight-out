"use client";

import { useState } from "react";
import { post } from "@/lib/client";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await post("/api/login", { password: new FormData(e.currentTarget).get("password") });
      // A full page load on purpose, so the new login applies everywhere.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block font-bold" htmlFor="password">Family password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
      {error && <p role="alert" className="font-semibold">{error}</p>}
      <button className="btn btn-dark w-full" disabled={busy}>{busy ? "Checking…" : "Log in"}</button>
    </form>
  );
}
