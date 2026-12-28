import type { Metadata, Viewport } from "next";
import { Lilita_One, Fredoka, Nunito, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Web3Provider } from "@/components/Web3Provider";

const lilitaOne = Lilita_One({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-lilita-one",
  display: "swap",
});

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-fredoka",
  display: "swap",
});

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "New Year Pepe ($NYPEPE) — Robinhood Chain",
  description:
    "Hold 500,000+ $NYPEPE on Robinhood Chain, pop your champagne bottle, and claim $10 in ETH from creator fees. One claim per honest wallet.",
  icons: {
    icon: "/images/nypepe-logo.png",
    apple: "/images/nypepe-logo.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#07A942",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${lilitaOne.variable} ${fredoka.variable} ${nunito.variable} ${jetbrainsMono.variable} scroll-smooth`}
    >
      <body className="bg-[#FBF3DF] text-[#111712] font-nunito antialiased overflow-x-clip">
        <Web3Provider>{children}</Web3Provider>
      </body>
    </html>
  );
}
