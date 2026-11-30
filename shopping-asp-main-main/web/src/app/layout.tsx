import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/shared/ui/Providers";

export const metadata: Metadata = {
  title: "CURATED FASHION — Gallery-Minimal Atelier",
  description:
    "Essential silhouettes & studio craft. Tailored outerwear, Italian suede footwear, and architectural leather goods.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:wght@400;500;600;700&family=Manrope:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
