import type { Metadata } from "next";
import { Book } from "@/components/Book";

export const metadata: Metadata = { title: "Review and book" };

export default function BookPage() {
  return <main><Book /></main>;
}
