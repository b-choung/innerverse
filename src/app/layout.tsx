import type { Metadata } from "next";
import { Cormorant_Garamond } from "next/font/google";
import localFont from "next/font/local";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { DemoBanner } from "@/components/layout/demo-banner";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-cormorant",
});

const maruBuri = localFont({
  src: [
    { path: "../fonts/MaruBuri-Regular.woff2", weight: "400" },
    { path: "../fonts/MaruBuri-SemiBold.woff2", weight: "600" },
  ],
  variable: "--font-maruburi",
  // ponytail: 전체 글리프 파일(굵기당 약 450KB)이라 preload하지 않는다. 느리면 서브셋으로 나눈다.
  preload: false,
});

export const metadata: Metadata = {
  title: "Innerverse",
  description: "The universe within you.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${cormorant.variable} ${maruBuri.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only bg-background p-3 focus:not-sr-only">
          본문으로 건너뛰기
        </a>
        <DemoBanner />
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
