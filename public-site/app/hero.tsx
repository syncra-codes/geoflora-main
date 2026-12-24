import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ImageIcon, Leaf, ScanLine } from "lucide-react";
import { supportedPlantCount } from "./landing-content";

function HeroPhone() {
  return (
    <figure className="hero-device" aria-label="Illustrative GeoFlora scan result suggesting Lagundi">
      <div className="hero-screen" aria-hidden="true">
        <Image src="/images/woodland-phone.webp" alt="" fill loading="eager" sizes="(max-width: 760px) 162px, 230px" />
        <div className="hero-screen-shade" />
        <div className="device-camera" />
        <div className="device-mode"><Leaf size={12} strokeWidth={2.3} /> Leaf scan</div>
        <div className="device-target"><i /><i /><i /><i /></div>
        <div className="device-match"><span>Suggested match</span><strong>Lagundi</strong></div>
        <div className="device-capture">
          <span className="device-side-control"><ImageIcon size={18} strokeWidth={1.65} /></span>
          <span className="device-shutter" />
          <span className="device-side-control device-scan-control"><ScanLine size={18} strokeWidth={1.65} /></span>
        </div>
        <div className="device-home" />
      </div>
    </figure>
  );
}

export function Hero() {
  return (
    <section className="hero" id="hero" data-header-tone="dark" aria-labelledby="hero-title">
      <div className="hero-art" aria-hidden="true">
        <picture>
          <source media="(max-width: 760px)" srcSet="/images/woodland-mobile.webp" />
          {/* The media source gives the above-the-fold image a separately framed mobile crop. */}
          <img src="/images/woodland-desktop.webp" alt="" fetchPriority="high" width={1672} height={941} />
        </picture>
      </div>
      <div className="hero-shade" />
      <div className="hero-inner">
        <h1 className="hero-name" id="hero-title" translate="no">GeoFlora</h1>
        <HeroPhone />
        <div className="hero-copy">
          <h2 className="hero-promise">Identify Philippine medicinal plants from a leaf photo.</h2>
          <p>Explore <strong>{supportedPlantCount} Philippine medicinal plant species</strong> in the app, with reviewed profiles and documented records in Luzon.</p>
          <a className="button button-lime" href="#download">Download GeoFlora <ArrowUpRight size={18} aria-hidden="true" /></a>
        </div>
        <div className="hero-explore">
          <div className="hero-secondary">
            <Link href="/map">Explore the map <ArrowUpRight size={14} aria-hidden="true" /></Link>
            <Link href="/plants">Browse the catalog <ArrowUpRight size={14} aria-hidden="true" /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}
