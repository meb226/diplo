import type { Metadata, Viewport } from "next";

import "./globals.css";
import { TabBar } from "@/components/TabBar";
import { ServiceWorker } from "@/components/ServiceWorker";

export const metadata: Metadata = {
  title: "Diplo",
  description: "Spot a diplomatic plate, get the country.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Diplo",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-180.png",
  },
};

export const viewport: Viewport = {
  // Matches the icon's background so the install splash and status bar are
  // continuous with the home-screen icon.
  themeColor: "#01113e",
  width: "device-width",
  initialScale: 1,
  // Stops iOS zooming the page when the camera input is tapped.
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-full flex-col">
        <ServiceWorker />
        <main className="mx-auto w-full max-w-md flex-1 px-4 pb-28 pt-6">
          {children}
        </main>
        <TabBar />
      </body>
    </html>
  );
}
