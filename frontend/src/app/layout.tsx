import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "RallyClub • Table Tennis Doubles League",
  description:
    "Continuous daily doubles Table Tennis League management with automated team shuffling, balanced scheduling, and live leaderboards.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="min-h-screen bg-[#F7F3EB] text-[#1E2E22] antialiased selection:bg-[#9BB89E]/40">
        {children}
      </body>
    </html>
  );
}
