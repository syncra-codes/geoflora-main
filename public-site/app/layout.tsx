import type { Metadata, Viewport } from "next";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import "@fontsource-variable/manrope";
import "lenis/dist/lenis.css";
import { Header } from "./header";
import "./globals.css";
import "./landing-experiences.css";
import "./readability.css";

export const viewport: Viewport = { themeColor: "#14251b" };

export const metadata: Metadata = {
  title: "GeoFlora | Identify Philippine Medicinal Plants",
  authors: [{ name: "Syncra" }],
  description: "Explore featured Philippine medicinal plants, documented Luzon records, and GeoFlora’s upcoming leaf identification app.",
  openGraph: { title: "GeoFlora | Identify Philippine Medicinal Plants", type: "website" },
  icons: { icon: "/images/mark-colored.png" },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>
    <a className="skip-link" href="#main">Skip to content</a>
    <Header />
    {children}
  </body></html>;
}
