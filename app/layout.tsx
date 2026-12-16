import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BAPPEDALITBANG ASSISTANT — Smart Chatbot & Knowledge Base",
  description:
    "Asisten cerdas berbasis dokumen resmi BAPPEDALITBANG untuk dukungan kerja ASN dan pelayanan informasi publik.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen flex flex-col bg-[#f4f6fa] text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
