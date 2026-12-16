import Image from "next/image";
import { StoreOptions } from "./store-options";
import { Footer } from "./footer";
import { Hero } from "./hero";
import { Features } from "./landing-features";
import { Disclosure } from "./disclosure";
import { Motion } from "./motion";
import { LandingScroll } from "./landing-scroll";
import { faqs, steps } from "./landing-content";
import { ScanDemo } from "./scan-demo";
import { WoodlandChapter } from "./woodland-chapter";

function HowItWorks() {
  return (
    <section className="how" aria-labelledby="how-title">
      <div className="container how-inner">
        <p className="section-label">How it works</p>
        <h2 id="how-title" aria-label="It starts with one leaf.">It starts with one <a className="woodland-pill" href="#scan-demo" aria-label="Open the woodland scene"><Image src="/images/scanner-woodland.webp" alt="" fill sizes="235px" unoptimized /></a> leaf.</h2>
        <ol className="steps">
          {steps.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.text}</p></li>)}
        </ol>
      </div>
    </section>
  );
}

function Audience() {
  return (
    <section className="audience" data-header-tone="dark" aria-labelledby="audience-title">
      <picture className="audience-art">
        <source media="(max-width: 760px)" srcSet="/images/garden-foliage-mobile.webp" />
        <img src="/images/garden-foliage.webp" alt="" loading="lazy" decoding="async" width={1600} height={900} />
      </picture>
      <div className="container audience-inner" data-reveal>
        <p className="section-label">Who it’s for</p>
        <h2 id="audience-title">Know what you’re looking for.</h2>
        <p>Start with a leaf in your garden, a local plant name, or a question about a traditional use. GeoFlora is for plantitos, home growers, and anyone researching Philippine medicinal plants, with sources, safety information, and records from Luzon.</p>
      </div>
    </section>
  );
}

function FAQ() {
  return (
    <section id="faq" className="section faq" data-header-tone="light" aria-labelledby="faq-title">
      <div className="container faq-grid">
        <div className="section-intro" data-reveal>
          <p className="section-label">FAQ</p>
          <h2 id="faq-title">Using<br />GeoFlora.</h2>
        </div>
        <div className="faq-items">
          {faqs.map(({question, answer}) => <Disclosure key={question} title={question}>
            <p className="disclosure-body">{answer}</p>
          </Disclosure>)}
        </div>
      </div>
    </section>
  );
}

async function Download() {
  return (
    <section id="download" className="section download" data-header-tone="light" aria-labelledby="download-title">
      <div className="container download-inner" data-reveal>
        <Image src="/images/mark-black.png" width={34} height={51} alt="" />
        <h2 id="download-title">Take GeoFlora <em>outside.</em></h2>
        <p>GeoFlora is coming to your phone. Explore 40 Philippine medicinal plant species when the app launches.</p>
        <StoreOptions />
      </div>
    </section>
  );
}

export default function Page() {
  return (
    <>
      <div id="top" />
      <main id="main" tabIndex={-1}>
        <Hero />
        <WoodlandChapter intro={<HowItWorks />}>
          <ScanDemo />
        </WoodlandChapter>
        <Features />
        <Audience />
        <FAQ />
        <Download />
      </main>
      <Footer />
      <LandingScroll />
      <Motion />
    </>
  );
}
