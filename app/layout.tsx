import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "KhataBot — a ledger in your chat",
  description:
    "A Telegram ledger for small shops: send sales, expenses, and credit in English, Hindi, or Kannada by text or voice.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
