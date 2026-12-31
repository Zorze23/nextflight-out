import type { Metadata, Viewport } from "next";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "NextFlight Out", template: "%s | NextFlight Out" },
  description: "Compare flights across several airports and send the list on WhatsApp.",
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#dcebfb" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <Header />
        {children}
      </body>
    </html>
  );
}
