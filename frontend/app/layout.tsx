import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { PRODUCT_CREDIT, PRODUCT_LINE, PRODUCT_NAME } from "@/lib/brand";
import "./globals.css";

// Served from this app's own address: a child's device never calls Google.
const jakarta = localFont({
  src: "../assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2",
  weight: "200 800",
  variable: "--font-jakarta",
  display: "swap",
});
const fraunces = localFont({
  src: "../assets/fonts/fraunces-latin-opsz-normal.woff2",
  weight: "100 900",
  variable: "--font-fraunces",
  display: "swap",
});
// One weight and the plain letters only: it is for the gold word in a heading.
const gold = localFont({
  src: "../assets/fonts/fraunces-latin-gold-italic.woff2",
  weight: "500",
  style: "italic",
  variable: "--font-gold",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: PRODUCT_NAME, template: `%s | ${PRODUCT_NAME}` },
  description: `${PRODUCT_LINE} ${PRODUCT_CREDIT}.`,
  applicationName: PRODUCT_NAME,
  robots: { index: false, follow: false },
  metadataBase: new URL(process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"),
};

export const viewport: Viewport = { themeColor: "#171338", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${jakarta.variable} ${fraunces.variable} ${gold.variable}`}>
      <body className="min-h-dvh bg-canvas font-sans text-content antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
