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
    <html lang="en" className="dark">
      <body className="antialiased bg-[#0b0f17] text-slate-100 h-screen w-screen overflow-hidden">
        {children}
      </body>
    </html>
  );
}
