import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";
import { informationPages } from "../information";
import { destinations } from "../landing-content";
import { Footer } from "../footer";
import { StoreOptions } from "../store-options";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(informationPages).map((info) => ({ info }));
}

export async function generateMetadata({ params }: { params: Promise<{ info: string }> }): Promise<Metadata> {
  const { info } = await params;
  const page = informationPages[info];
  return page ? { title: `${page.title} | GeoFlora`, description: page.lead } : {};
}

export default async function Information({ params }: { params: Promise<{ info: string }> }) {
  const { info } = await params;
  const page = informationPages[info];
  if (!page) notFound();
  return <>
    <main id="main" tabIndex={-1} className="information-page container public-reading-page">
      <Link className="information-back" href="/"><ArrowLeft size={17} aria-hidden="true" />Back to GeoFlora</Link>
      <h1>{page.title}</h1>
      <p className="information-lead">{page.lead}</p>
      {info === "get-the-app" && <div id="store-options"><StoreOptions /></div>}
      <div className="information-sections">{page.sections.map(({ title, text, pending }) =>
        <section className={pending ? "information-pending" : undefined} key={title}>
          {pending && <span className="pending-label">Awaiting confirmation</span>}
          <h2>{title}</h2><p>{text}</p>
          {info === "support" && destinations.support && <a className="text-link" href={destinations.support}>Contact support <ArrowUpRight size={17} aria-hidden="true" /></a>}
        </section>)}</div>
      {info === "sources" && <Link className="text-link" href="/map">Explore the cited records <ArrowUpRight size={17} aria-hidden="true" /></Link>}
    </main>
    <Footer />
  </>;
}
