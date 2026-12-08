import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Playfair_Display } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-display-serif",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: {
    default: "Portfolio | Data Analyst & Développeur Web",
    template: "%s | Portfolio",
  },
  description: "Portfolio de projets data et web : analyse de données, tableaux de bord et applications web.",
  openGraph: {
    type: "website",
    locale: "fr_FR",
    title: "Portfolio | Data Analyst & Développeur Web",
    description: "Portfolio de projets data et web : analyse de données, tableaux de bord et applications web.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Portfolio | Data Analyst & Développeur Web",
    description: "Portfolio de projets data et web : analyse de données, tableaux de bord et applications web.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a1628",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} ${playfair.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}