import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { ThemeProvider } from "@/components/navigation/ThemeProvider";
import { BottomNav } from "@/components/navigation/BottomNav";
import { ClientHeader } from "@/components/navigation/ClientHeader";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { PWAInstallGuide } from "@/components/ui/PWAInstallGuide";
import { ReduxProvider } from "@/components/providers/ReduxProvider";
import { AppToaster } from "@/components/providers/AppToaster";
import { SecurityProvider } from "@/components/providers/SecurityProvider";
import { NotificationProvider } from "@/components/providers/NotificationProvider";
import { GlobalLoadingBar } from "@/components/ui/GlobalLoadingBar";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { GlobalModals } from "@/components/modals/GlobalModals";
import { ServiceWorkerRegistration } from "@/components/providers/ServiceWorkerRegistration";
import { DataFreshness } from "@/components/providers/DataFreshness";
import { OfflineBanner } from "@/components/ui/OfflineBanner";
import { ScrollToTop } from "@/components/navigation/ScrollToTop";
import { EdgeSwipeBack } from "@/components/navigation/EdgeSwipeBack";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "FinEase",
  description: "See what you own, what you owe and where your money is going.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "FinEase",
  },
  icons: {
    icon: "/favicon.svg",
    apple: "/icon-192x192.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#020408" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      // On the root, where the font settings in globals.css look them up.
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-[100dvh] flex flex-col font-body bg-background-light dark:bg-background-dark text-slate-900 dark:text-slate-100 antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <ReduxProvider>
            <GlobalLoadingBar />
            <AuthProvider>
              <NotificationProvider>
                <OfflineBanner />
                <SecurityProvider>
                  <ServiceWorkerRegistration />
                  <DataFreshness />
                  <ClientHeader />
                  <CommandPalette />
                  <GlobalModals />
                  <main className="flex flex-col flex-1 w-full relative">
                    <Suspense fallback={null}>
                      <RequireAuth>{children}</RequireAuth>
                    </Suspense>
                  </main>
                  <BottomNav />
                  <PWAInstallGuide />
                  <ScrollToTop />
                  <EdgeSwipeBack />
                </SecurityProvider>
                <AppToaster />
              </NotificationProvider>
            </AuthProvider>
          </ReduxProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
