"use client";

import Link from "next/link";
import { ArrowUpRight, BookOpen, Leaf, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { plants as previewPlants, supportedPlantCount } from "./landing-content";
import { apiMode, media, plantName, type PlantCard } from "./public-api";
import { usePublic } from "./use-public";
import { Disclosure } from "./disclosure";
import { MorePlants } from "./more-plants";

const specimens = [
  { photo: "/images/field-guide-lagundi.webp", alt: "Illustration of Lagundi’s narrow, serrated leaflets" },
  { photo: "/images/field-guide-tawa-tawa.webp", alt: "Illustration of Tawa-tawa’s small oval leaves and branching stems" },
] as const;

type DisplayPlant = {
  id: string;
  name: string;
  scientific: string;
  summary?: string;
  photo?: string;
  alt: string;
  live: boolean;
};

function PreviewBody({ items }: { items: DisplayPlant[] }) {
  const [index, setIndex] = useState(0);
  const safeIndex = index < items.length ? index : 0;
  const plant = items[safeIndex];
  const profileHref = plant.live ? `/plants/view?plant=${encodeURIComponent(plant.id)}` : `/plants/${plant.id}`;

  return (
    <div className="catalog-preview">
      <div className="catalog-photo">
        {items.map((item, number) => item.photo ? <picture key={item.id} className="catalog-plate"
          data-active={safeIndex === number}>
          <img src={item.photo} alt={safeIndex === number ? item.alt : ""} width={1024} height={1280} loading="lazy" decoding="async" />
        </picture> : null)}
        <span>{plant.live ? "Published catalog entry" : "Illustrative specimen"}</span>
      </div>
      <div className="catalog-reader">
        <div className="catalog-picker" role="group" aria-label="Choose a plant">
          {items.map((item, number) => <button key={item.id} type="button" aria-pressed={safeIndex === number}
            onClick={() => setIndex(number)}>{item.name}</button>)}
          <MorePlants context="catalog" featuredNames={items.filter((item) => item.live).slice(0, 2).map((item) => item.name)}>
            <Link className="text-link" href="/plants">Browse catalog <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </MorePlants>
        </div>
        <div className="catalog-species" aria-live="polite"><div key={plant.id} className="catalog-species-enter"><h4>{plant.name}</h4><p><em>{plant.scientific}</em></p></div></div>
        <p>{plant.summary || `Explore examples from the app’s ${supportedPlantCount} species catalog. See how each profile brings names, growing and care guidance, sources and safety information together.`}</p>
        <Disclosure title="Full profile preview" variant="profile">
          <div className="catalog-profile-sections disclosure-body">
            <p><Leaf size={17} aria-hidden="true" /><span><strong>Overview and care</strong> · How to plant, care &amp; maintain each species.</span></p>
            <p><BookOpen size={17} aria-hidden="true" /><span><strong>Reported traditional uses</strong> · Community and published reports with citations.</span></p>
            <p><ShieldAlert size={17} aria-hidden="true" /><span><strong>Safety and warnings</strong> · Visible cautions in the reviewed profile.</span></p>
            <Link className="text-link" href={profileHref}>Open {plant.name} profile <ArrowUpRight size={15} aria-hidden="true" /></Link>
          </div>
        </Disclosure>
      </div>
    </div>
  );
}

function LiveCatalogPreview() {
  const { data } = usePublic<{ data: PlantCard[]; meta: { total: number } }>("/plants?limit=6");
  const fallback: DisplayPlant[] = previewPlants.map((plant, number) => ({
    id: plant.id,
    name: plant.name,
    scientific: plant.scientific,
    photo: specimens[number]?.photo,
    alt: specimens[number]?.alt ?? plant.name,
    live: false,
  }));
  const liveItems: DisplayPlant[] = (data?.data ?? []).map((plant) => ({
    id: plant.slug,
    name: plantName(plant),
    scientific: plant.scientificName ?? "",
    summary: plant.summary,
    photo: plant.thumbUrl ? media(plant.thumbUrl) : undefined,
    alt: `${plantName(plant)} photo`,
    live: true,
  }));
  return <PreviewBody items={liveItems.length > 0 ? liveItems : fallback} />;
}

export function CatalogPreview() {
  if (apiMode) return <LiveCatalogPreview />;
  const fallback: DisplayPlant[] = previewPlants.map((plant, number) => ({
    id: plant.id,
    name: plant.name,
    scientific: plant.scientific,
    photo: specimens[number]?.photo,
    alt: specimens[number]?.alt ?? plant.name,
    live: false,
  }));
  return <PreviewBody items={fallback} />;
}
