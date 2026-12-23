import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { StoreProvider } from "@/lib/store";
import { PRODUCT_CREDIT, PRODUCT_NAME, PRODUCT_SCOPE } from "@/lib/brand";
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

export const metadata: Metadata = {
  title: { default: PRODUCT_NAME, template: `%s | ${PRODUCT_NAME}` },
  description: `Maths practice at home for ${PRODUCT_SCOPE}. ${PRODUCT_CREDIT}.`,
  applicationName: PRODUCT_NAME,
  robots: { index: false, follow: false },
  metadataBase: new URL(process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"),
};

export const viewport: Viewport = { themeColor: "#26215C", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${jakarta.variable} ${fraunces.variable}`}>
      <body className="min-h-dvh bg-canvas font-sans text-content antialiased" suppressHydrationWarning>
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
