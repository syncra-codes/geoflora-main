import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { ExploreFrame } from "../../explore-frame";
import { MiniMap } from "../mini-map";
import { philMedicUrl, previewPlants, sourceDatasets } from "../../preview-data";

type Props = { params: Promise<{ plant: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return previewPlants.map(({ id }) => ({ plant: id })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { plant: slug } = await params;
  const plant = previewPlants.find(({ id }) => id === slug);
  return plant ? { title: `${plant.name} | GeoFlora catalog preview` } : {};
}

export default async function PlantPage({ params }: Props) {
  const { plant: id } = await params;
  const plant = previewPlants.find((entry) => entry.id === id);
  if (!plant) notFound();

  return <ExploreFrame>
    <Link href="/plants" className="information-back"><ArrowLeft size={17} aria-hidden="true" />Back to the catalog</Link>
    <div className="explore-profile">
      <div className="explore-profile-copy">
        <p className="section-label">Catalog preview</p>
        <h1>{plant.name}</h1>
        <p className="explore-scientific"><em>{plant.scientific}</em></p>
        <p>Also listed as {plant.english} in <a href={philMedicUrl}>PhilMedic</a>.</p>
        <p>Reviewed identification guidance, traditional-use reports, and safety information are awaiting publication.</p>
        <a className="button button-dark" href="#records">See where it is recorded <ArrowUpRight size={17} aria-hidden="true" /></a>
      </div>
      <figure><div className="explore-plant-image"><Image src={plant.illustration} alt="" fill sizes="(max-width: 760px) 90vw, 45vw" /></div>
        <figcaption>GeoFlora illustration</figcaption></figure>
    </div>
    <section id="records" className="explore-records">
      <h2>Where it is recorded</h2>
      <p>Explore sources, observation years, and licenses for {plant.provinces.length} Luzon areas. Past records describe documented observations.</p>
      <MiniMap plant={plant.id} name={plant.name} />
      <Link href={`/map?plant=${plant.id}`} className="text-link">Open the map for {plant.name} <ArrowUpRight size={18} aria-hidden="true" /></Link>
      <ul>{plant.provinces.map((province) => <li key={province.id}>
        <h3><Link href={`/map?plant=${plant.id}&province=${province.id}`}>{province.name}</Link></h3>
        <ul>{province.records.map((record) => {
          const source = sourceDatasets[record.dataset];
          return <li key={record.dataset + record.license}><a href={source.url}>{source.title}</a>
            <span>{Object.keys(record.years).join(", ")} · {record.license}</span></li>;
        })}</ul>
      </li>)}</ul>
    </section>
    <p className="explore-note">GeoFlora is for education only. Get qualified advice before using a medicinal plant.</p>
  </ExploreFrame>;
}
