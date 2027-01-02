
import Link from "next/link";
import type { Metadata } from "next";
import { Manrope, DM_Sans } from "next/font/google";
import "react-phone-number-input/style.css";
import "./globals.css";
import { Suspense } from "react";
import MobileNav from "@/components/mobile-nav";
import NavigationProgress from "@/components/navigation-progress";
import { getCurrentUser } from "@/lib/supabase/current-user";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const themeScript = `try{const theme=localStorage.getItem("kakidoki:theme");if(["light","blue","purple","pink"].includes(theme))document.documentElement.dataset.theme=theme}catch{}`;

export const metadata: Metadata = {
  title: {
    default: "KakiDoki — Discover Stories",
    template: "%s | KakiDoki",
  },
  description:
    "Discover stories, track your reading journey, and connect with the community.",
};

async function AccountMobileNav() {
  return <MobileNav signedIn={Boolean(await getCurrentUser())} />;
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Runs before the page is painted, so light mode never flashes dark. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body
        className={`${manrope.variable} ${dmSans.variable} antialiased`}
      >
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        {children}
        <footer className="border-t border-ink/10 bg-canvas px-6 pb-24 pt-8 text-center text-sm text-ink-faint md:pb-8">
          © {new Date().getFullYear()} KakiDoki. All rights reserved. ·{" "}
          <Link href="/terms" className="hover:text-ink hover:underline">
            Terms and Conditions
          </Link>
          <p className="mt-2">
            Comic catalog data from the{" "}
            <a href="https://www.comics.org/" className="hover:text-ink hover:underline">
              Grand Comics Database
            </a>. Cover artwork belongs to its respective rights holders.
          </p>
        </footer>
        <Suspense fallback={<MobileNav />}>
          <AccountMobileNav />
        </Suspense>
      </body>
    </html>
  );
}
