import type { Metadata } from "next";
import { Multi } from "@/components/Multi";

export const metadata: Metadata = { title: "Multi-city" };

export default function MultiPage() {
  return <main><Multi /></main>;
}
