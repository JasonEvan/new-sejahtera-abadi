import type { Metadata, Viewport } from "next";
import { SerwistProvider } from "@serwist/turbopack/react";
import { Poppins } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import QueryProvider from "@/components/providers/QueryProvider";
import PwaInstallToast from "@/components/providers/PwaInstallToast";
import { Toaster } from "sonner";
import DialogProvider from "@/components/providers/DialogProvider";
import AlertDialogProvider from "@/components/providers/AlertDialogProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Sejahtera Abadi",
  description: "Aplikasi untuk mengelola data perusahaan Sejahtera Abadi",
  appleWebApp: { capable: true, title: "Sejahtera Abadi" },
  icons: { apple: "/pwa/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#18181b" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${poppins.variable} font-sans antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <QueryProvider>
            <SerwistProvider
              swUrl="/serwist/sw.js"
              disable={process.env.NODE_ENV !== "production"}
              cacheOnNavigation={false}
              reloadOnOnline={false}
              options={{ scope: "/", updateViaCache: "none" }}
            >
              <TooltipProvider>{children}</TooltipProvider>
            </SerwistProvider>
            <DialogProvider />
            <AlertDialogProvider />
          </QueryProvider>
          {process.env.NODE_ENV === "production" && <PwaInstallToast />}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
