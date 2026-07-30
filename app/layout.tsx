import type { Metadata } from "next";
import "./globals.css";
import { PillNavbar } from "@/components/PillNavbar";

export const metadata: Metadata = {
  title: "XMesh — Marketplace & Commerce Hub for x402 AI Services",
  description: "Premium light-themed SaaS platform for x402 autonomous AI payments, discovery, and facilitator telemetry.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="light">
      <body className="bg-slate-50 text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-900 min-h-screen relative">
        {/* Floating Fluid Pillbar Navbar */}
        <PillNavbar />

        {/* Main Content Viewport */}
        <main className="pt-24 px-4 sm:px-8 pb-16 max-w-7xl mx-auto min-h-screen">
          {children}
        </main>
      </body>
    </html>
  );
}
