import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PwaRegister from "@/components/PwaRegister";
import CommandPalette from "@/components/CommandPalette";
import { Toaster } from "@/components/ui";
import SandboxBanner from "@/components/SandboxBanner";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display-face", display: "swap" });
const body = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: "ProjectBridge Pakistan — Industry-driven Final Year Projects",
  description:
    "Connecting Pakistani students, supervisors, universities and companies to turn Final Year Projects into real industry solutions.",
  appleWebApp: { capable: true, title: "ProjectBridge", statusBarStyle: "default" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#157049",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-screen flex flex-col">
        <StoreProvider>
          <SandboxBanner />
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <PwaRegister />
          <CommandPalette />
          <Toaster />
        </StoreProvider>
      </body>
    </html>
  );
}
