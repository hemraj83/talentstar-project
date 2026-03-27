"use client"

/**
 * Global client provider stack for the app shell.
 * Order: theme → i18n → wallet (wallet may read locale / theme for display).
 */
import ThemeProvider from "@/components/providers/ThemeProvider"
import { I18nProvider } from "@/components/providers/I18nProvider"
import { WalletProvider } from "@/components/providers/WalletProvider"

export default function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <I18nProvider>
        <WalletProvider>{children}</WalletProvider>
      </I18nProvider>
    </ThemeProvider>
  )
}
