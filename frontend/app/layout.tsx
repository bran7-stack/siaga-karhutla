import type { Metadata } from "next";
import type { ReactNode } from "react";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import Header from "@/components/Header";
import { LanguageProvider } from "@/lib/language-context";

export const metadata: Metadata = {
  title: "Siaga Karhutla - Sistem Peringatan Dini Karhutla",
  description:
    "Prototipe sistem peringatan dini karhutla Indonesia berbasis integrasi sensor IoT, open API cuaca, titik panas satelit NASA FIRMS, dan Web GIS.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        <LanguageProvider>
          <div className="flex min-h-screen flex-col">
            <Header />
            <main className="flex-1">{children}</main>
          </div>
        </LanguageProvider>
      </body>
    </html>
  );
}
