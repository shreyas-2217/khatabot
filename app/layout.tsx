import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KhataBot — Telegram ledger for Indian shops",
  description: "Voice and text entries in English, Hindi, or Kannada. AI parsing, confirmation before save, dashboard with charts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Familjen+Grotesk:wght@500;600&family=IBM+Plex+Sans:wght@400;500&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
