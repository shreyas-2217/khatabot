import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "KhataBot dashboard",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen px-4 py-8 sm:px-8">{children}</div>;
}
