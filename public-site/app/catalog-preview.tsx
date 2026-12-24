"use client";

import Link from "next/link";
import { ArrowUpRight, BookOpen, Leaf, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { plants, supportedPlantCount } from "./landing-content";
import { Disclosure } from "./disclosure";
import { MorePlants } from "./more-plants";

const specimens = [
  { photo: "/images/field-guide-lagundi.webp", alt: "Illustration of Lagundi’s narrow, serrated leaflets" },
  { photo: "/images/field-guide-tawa-tawa.webp", alt: "Illustration of Tawa-tawa’s small oval leaves and branching stems" },
] as const;

export function CatalogPreview() {
  const [index, setIndex] = useState(0);
  const plant = plants[index];
  return (
    <div className="catalog-preview">
      <div className="catalog-photo">
        {specimens.map((specimen, number) => <picture key={specimen.photo} className="catalog-plate"
          data-active={index === number}>
          <img src={specimen.photo} alt={index === number ? specimen.alt : ""} width={1024} height={1280} loading="lazy" decoding="async" />
        </picture>)}
        <span>Illustrative specimen</span>
      </div>
      <div className="catalog-reader">
        <div className="catalog-picker" role="group" aria-label="Choose an example plant">
          {plants.map(({ id, name }, number) => <button key={id} type="button" aria-pressed={index === number}
            onClick={() => setIndex(number)}>{name}</button>)}
          <MorePlants context="catalog">
            <a className="text-link" href="#download">See app availability <ArrowUpRight size={16} aria-hidden="true" /></a>
          </MorePlants>
        </div>
        <div className="catalog-species" aria-live="polite"><div key={plant.id} className="catalog-species-enter"><h4>{plant.name}</h4><p><em>{plant.scientific}</em></p></div></div>
        <p>Explore two examples from the app’s {supportedPlantCount}-species catalog. See how each profile brings names, identifying features, sources and safety information together.</p>
        <Disclosure title="Full profile preview" variant="profile">
          <div className="catalog-profile-sections disclosure-body">
            <p><Leaf size={17} aria-hidden="true" /><span><strong>Overview and care</strong> · Identification and growing information.</span></p>
            <p><BookOpen size={17} aria-hidden="true" /><span><strong>Reported traditional uses</strong> · Community and published reports with citations.</span></p>
            <p><ShieldAlert size={17} aria-hidden="true" /><span><strong>Safety and warnings</strong> · Visible cautions in the reviewed profile.</span></p>
            <Link className="text-link" href="/map">Explore recorded distribution <ArrowUpRight size={15} aria-hidden="true" /></Link>
          </div>
        </Disclosure>
      </div>
    </div>
  );
}
