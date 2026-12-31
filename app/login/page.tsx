import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default function Login() {
  return (
    <main className="grid min-h-dvh place-items-center bg-brand-soft p-4">
      <div className="w-full max-w-sm">
        <h1 className="mb-6 flex items-center gap-3 text-3xl font-extrabold"><Logo className="h-14" />NextFlight Out</h1>
        <LoginForm />
      </div>
    </main>
  );
}
