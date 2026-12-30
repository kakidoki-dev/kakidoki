
import type { Metadata } from "next";
import { Manrope, DM_Sans } from "next/font/google";
import "react-phone-number-input/style.css";
import "./globals.css";
import NavigationCursor from "@/components/navigation-cursor";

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

export const metadata: Metadata = {
  title: "Kakidoki — Discover Manga",
  description:
    "Discover manga, track your reading journey, and connect with the community.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${manrope.variable} ${dmSans.variable} antialiased`}
      >
        <NavigationCursor />
        {children}
      </body>
    </html>
  );
}
