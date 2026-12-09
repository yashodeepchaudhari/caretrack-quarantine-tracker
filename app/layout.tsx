import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Toasts } from "@/components/AppShell";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CareTrack · Quarantine Centre Temperature & Discharge Tracker",
  description: "Daily temperature tracking, doctor rounds, discharge workflow and outcome monitoring for a virus quarantine & treatment centre.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-slate-50 text-slate-900">
        <StoreProvider>
          {children}
          <Toasts />
        </StoreProvider>
      </body>
    </html>
  );
}
