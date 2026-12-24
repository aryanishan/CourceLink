import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "universal_ide — Universal IDE + SQL Practice Platform",
  description:
    "Name a file and start coding. The extension picks the language and runtime. Nothing to install.",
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
        className="antialiased bg-[#171B28] text-[#E9EBF4] text-[14px] h-screen w-screen overflow-hidden"
      >
        {children}
      </body>
    </html>
  );
}
