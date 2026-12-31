import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default function Login() {
  return (
    <main className="grid min-h-dvh place-items-center bg-sign p-4">
      <div className="w-full max-w-sm">
        <h1 className="mb-4 text-3xl font-extrabold">NextFlight Out</h1>
        <LoginForm />
      </div>
    </main>
  );
}
