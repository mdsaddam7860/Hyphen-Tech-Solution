import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Sign In",
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminAuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#f4f7f8] text-[#1b2b36]">{children}</div>;
}
