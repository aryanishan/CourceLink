import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Universal IDE + SQL Lab | CourceLink",
  description:
    "One IDE. Every programming language. Local or cloud storage. Zero environment setup.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="antialiased bg-[#0b0e14] text-[#e2e8f0] h-screen w-screen overflow-hidden"
      >
        {children}
      </body>
    </html>
  );
}
