import type { ReactNode } from "react";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Nav } from "./_components/nav";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jbmono", display: "swap" });

export const metadata = {
  title: "Customs Pipeline",
  description: "Cross-border customs compliance pipeline",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`}>
      <body>
        <Nav />
        <div className="container">{children}</div>
      </body>
    </html>
  );
}
