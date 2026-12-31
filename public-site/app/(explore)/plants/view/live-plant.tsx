"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { apiMode, careItems, media, plantName, safeHref, type PlantDetail } from "../../../public-api";
import { usePublic } from "../../../use-public";
import { MiniMap } from "../mini-map";

const join = (values?: string[]) => values?.filter(Boolean).join(", ");

export function LivePlant() {
  const slug = useSearchParams().get("plant") ?? "";
  if (!apiMode || !slug) return <p>Choose a plant from <Link href="/plants">the catalog</Link>.</p>;
  return <Profile key={slug} slug={slug} />;
}

function Profile({ slug }: { slug: string }) {
  const { data: plant, status, retry } = usePublic<PlantDetail>(`/plants/${encodeURIComponent(slug)}`);
  if (status === 404) return <><h1>That plant is not published.</h1><p><Link href="/plants">See the catalog</Link></p></>;
  if (status !== undefined) return <div className="explore-empty"><h2>The plant couldn’t load.</h2>
    <button className="button button-dark" type="button" onClick={retry}>Try again</button></div>;
  if (!plant) return <p role="status">Loading the plant…</p>;

  const facts = [
    ["Family", plant.family], ["Local names", join(plant.localNames)], ["Also known as", join(plant.scientificSynonyms)],
    ["Parts used", join(plant.partsUsed)], ["Habitat", plant.habitat], ["Season", plant.season],
  ].filter(([, value]) => value);
  const care = careItems(plant.cultivation);
  const sections = [
    ["Description", plant.description],
    ["Reported traditional uses", plant.reportedUses], ["Preparation", plant.preparationNotes], ["Cautions", plant.cautions],
  ].filter(([, value]) => value);

  return <>
    <div className="explore-profile">
      <div className="explore-profile-copy">
        <p className="section-label">{plant.isToxic ? "Toxic plant" : "Plant profile"}</p>
        <h1>{plantName(plant)}</h1>
        <p className="explore-scientific"><em>{plant.scientificName}</em></p>
        {plant.englishName && plant.englishName !== plantName(plant) && <p>In English: {plant.englishName}</p>}
        {plant.summary && <p>{plant.summary}</p>}
        {plant.isToxic && <p role="note"><strong>Warning.</strong> {plant.toxicWarningText}
          {join(plant.toxicParts) && ` Toxic parts: ${join(plant.toxicParts)}.`}</p>}
        <Link href={`/map?plant=${plant.slug}`} className="button button-dark">See where it is recorded <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </div>
      {plant.imageUrl && <figure><div className="explore-plant-image">
        {/* eslint-disable-next-line @next/next/no-img-element -- served by the API, not by this site */}
        <img src={media(plant.imageUrl)} alt={`${plantName(plant)}`} /></div>
        <figcaption>{[plant.imageCredit, plant.imageLicense].filter(Boolean).join(" · ")}</figcaption></figure>}
    </div>
    <section className="explore-records">
      {facts.length > 0 && <ul>{facts.map(([label, value]) => <li key={label}><h3>{label}</h3><p>{value}</p></li>)}</ul>}
      {sections.map(([title, body]) => <div key={title}><h2>{title}</h2><p>{body}</p></div>)}
      {care.length > 0 && <div>
        <h2>How to plant &amp; care for it</h2>
        <ul>{care.map((item) => <li key={item.key}><h3>{item.label}</h3><p>{item.value}</p></li>)}</ul>
      </div>}
      <h2>Where it is recorded</h2>
      <MiniMap plant={plant.slug} name={plantName(plant)} />
      <h2>Sources</h2>
      <ul>{plant.sources.map((source) => {
        const href = safeHref(source.urlOrRef);
        return <li key={source.title + source.year}>
          <h3>{href
            ? <a href={href} target="_blank" rel="noopener noreferrer">{source.title}</a> : source.title}</h3>
          <p>{[source.author, source.year, href ? "" : source.urlOrRef, join([...new Set(source.locators)])].filter(Boolean).join(" · ")}</p>
        </li>;
      })}</ul>
    </section>
  </>;
}