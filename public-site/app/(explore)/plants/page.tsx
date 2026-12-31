import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { supportedPlantCount } from "../../landing-content";
import { ExploreFrame, ExploreHeading } from "../explore-frame";
import { philMedicUrl, previewPlants } from "../preview-data";
import { CatalogBrowser } from "./catalog-browser";
import { LiveCatalog } from "./live-catalog";
import { apiMode } from "../../public-api";

export const metadata: Metadata = { title: apiMode ? "Plant catalog | GeoFlora" : "Plant catalog preview | GeoFlora" };

export default function PlantsPage() {
  if (apiMode) return <ExploreFrame>
    <ExploreHeading title="Plant catalog.">Published plants, with their sources and safety information.</ExploreHeading>
    <LiveCatalog />
    <Link className="text-link" href="/map">Open the distribution map <ArrowUpRight size={17} aria-hidden="true" /></Link>
  </ExploreFrame>;
  return <ExploreFrame>
    <ExploreHeading title="Plant catalog.">Explore two featured plants and their documented records in Luzon. The reviewed catalog of {supportedPlantCount} species is awaiting publication.</ExploreHeading>
    <CatalogBrowser entries={previewPlants.map((plant) => ({
      id: plant.id,
      terms: `${plant.name} ${plant.scientific} ${plant.english}`.toLowerCase(),
      card: <Link href={`/plants/${plant.id}`} className="explore-plant-card">
        <div className="explore-plant-image"><Image src={plant.illustration} alt="" fill sizes="(max-width: 640px) 90vw, 45vw" /></div>
        <div className="explore-plant-label">
          <h2>{plant.name}</h2><ArrowUpRight aria-hidden="true" size={24} />
          <em>{plant.scientific}</em>
          <span>{plant.provinces.length} Luzon areas with records</span>
        </div>
      </Link>,
    }))} />
    <p className="explore-note">See the <a href={philMedicUrl}>PhilMedic dataset</a> for the project’s {supportedPlantCount} species scope. Featured images are illustrations.</p>
    <Link className="text-link" href="/scan">Scan a leaf in the app <ArrowUpRight size={17} aria-hidden="true" /></Link>
  </ExploreFrame>;
}
