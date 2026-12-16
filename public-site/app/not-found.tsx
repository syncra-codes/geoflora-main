import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Footer } from "./footer";

export default function NotFound() {
  return <>
    <main id="main" tabIndex={-1} className="information-page container public-reading-page">
      <h1>Page not found.</h1>
      <p className="information-lead">Start from GeoFlora to find the map, plant catalog, or app information.</p>
      <Link className="information-back" href="/"><ArrowLeft size={17} aria-hidden="true" />Back to GeoFlora</Link>
    </main>
    <Footer />
  </>;
}
