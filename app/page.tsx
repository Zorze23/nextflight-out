import { ClientOnly } from "@/components/ClientOnly";
import { SearchForm } from "@/components/SearchForm";

export default function Home() {
  return (
    <main className="mx-auto max-w-lg px-4 py-6">
      <h1 className="mb-5 text-2xl font-extrabold">Find a flight out</h1>
      <ClientOnly fallback={<p className="min-h-dvh text-soft">Loading…</p>}><SearchForm /></ClientOnly>
    </main>
  );
}
