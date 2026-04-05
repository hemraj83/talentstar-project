import "./globals.css"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import AppProviders from "@/components/providers/AppProviders"

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
})

export const metadata: Metadata = {
  title: "TalentStar — Global Talent Discovery",
  description:
    "A premium global talent discovery platform for videos and live performances.",
}

/**
 * Root layout — global HTML shell + client providers only.
 * Application chrome (Header, Sidebar, rails) lives in `app/(main)/layout.tsx`.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full`} suppressHydrationWarning>
      <body className="min-h-full bg-[var(--ts-bg)] text-[var(--ts-text)] ts-scrollbar">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
