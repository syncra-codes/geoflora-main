import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { steps } from "../../landing-content";
import { ExploreFrame } from "../explore-frame";

export const metadata: Metadata = { title: "Scan in the app | GeoFlora" };

export default function ScanPage() {
  return <ExploreFrame>
    <div className="explore-profile">
      <div className="explore-profile-copy">
        <h1>Scan a leaf in the app.</h1>
        <p>GeoFlora’s mobile app uses a leaf photo to suggest a species. Compare the result with the plant profile and confirm the identification before using the plant.</p>
        <Link className="button button-dark" href="/get-the-app">See app availability <ArrowUpRight size={18} aria-hidden="true" /></Link>
      </div>
      <div className="explore-plant-image"><Image src="/images/woodland-mobile.webp" alt="" fill sizes="(max-width: 760px) 90vw, 45vw" /></div>
    </div>
    <section className="explore-records">
      <h2>How a leaf scan works</h2>
      <ol className="explore-steps">{steps.map(({ title, text }) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
      <p>Use even light and a plain background for a clearer photo. You can also <Link href="/plants">browse the catalog</Link> or <Link href="/map">explore the map</Link> here on the web.</p>
    </section>
  </ExploreFrame>;
}
