import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Phones were laying the whole app out at a 1280px desktop width because no viewport was declared.
  maximumScale: 5,
  themeColor: "#141415",
};

export const metadata: Metadata = {
  title: "SDEX Studio: visual UI platform",
  description:
    "Build, edit and compose user interfaces as a structured AST. Export real React + TypeScript + Tailwind code.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Set by middleware: the nonce the CSP will accept for this request.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" className="dark" data-theme="dark" suppressHydrationWarning>
      <body className="h-full antialiased"><script nonce={nonce} dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem(\"forge-theme\")===\"light\")document.documentElement.dataset.theme=\"light\"}catch(e){}" }} />{children}</body>
    </html>
  );
}
