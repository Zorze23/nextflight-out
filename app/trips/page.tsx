import type { Metadata } from "next";
import { Trips } from "@/components/Trips";

export const metadata: Metadata = { title: "Round trips" };

export default function TripsPage() {
  return <main><Trips /></main>;
}
