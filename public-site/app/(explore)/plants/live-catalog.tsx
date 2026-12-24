"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { media, plantName, type PlantCard } from "../../public-api";
import { usePublic } from "../../use-public";

export function LiveCatalog() {
  const [query, setQuery] = useState("");
  const text = query.trim();
  const { data, status, retry } = usePublic<{ data: PlantCard[]; meta: { total: number } }>(
    `/plants?limit=100${text ? `&q=${encodeURIComponent(text)}` : ""}`);

  return <section aria-label="Published plants">
    <div className="explore-catalog-tools">
      <label className="explore-search">
        <span>Search plants</span>
        <span><Search size={19} aria-hidden="true" /><input type="search" name="plant" value={query} maxLength={100}
          autoComplete="off" placeholder="A local or scientific name…" onChange={(event) => setQuery(event.target.value)} /></span>
      </label>
      <p role="status">{data ? `${data.meta.total} ${data.meta.total === 1 ? "plant" : "plants"} published` : status === undefined ? "Loading plants…" : ""}</p>
    </div>
    {status !== undefined && <div className="explore-empty"><h2>The catalog couldn’t load.</h2>
      <button className="button button-dark" type="button" onClick={retry}>Try again</button></div>}
    {data && !data.data.length && <div className="explore-empty">
      <h2>{text ? "No plants match your search." : "Nothing is published yet."}</h2></div>}
    {data && data.data.length > 0 && <ul className="explore-plant-grid">{data.data.map((plant) => <li key={plant.slug}>
      <Link href={`/plants/view?plant=${plant.slug}`} className="explore-plant-card">
        {plant.thumbUrl && <div className="explore-plant-image">
          {/* eslint-disable-next-line @next/next/no-img-element -- served by the API, not by this site */}
          <img src={media(plant.thumbUrl)} alt="" loading="lazy" /></div>}
        <div className="explore-plant-label">
          <h2>{plantName(plant)}</h2><ArrowUpRight aria-hidden="true" size={24} />
          <em>{plant.scientificName}</em>
          <span>{[plant.family, plant.isToxic ? "Toxic: read the warning" : ""].filter(Boolean).join(" · ")}</span>
        </div>
      </Link>
    </li>)}</ul>}
  </section>;
}