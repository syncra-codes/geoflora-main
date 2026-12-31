"use client";

import { Plus } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { DisclosurePanel } from "./disclosure";
import { supportedPlantCount } from "./landing-content";
import { apiMode, featuredPlantsText, plantName, type PlantCard } from "./public-api";
import { usePublic } from "./use-public";

function MorePlantsView({ context, names, children }: { context: "map" | "catalog"; names?: string[]; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const pair = featuredPlantsText(names);

  return <div className="more-plants" onKeyDown={(event) => {
    if (event.key !== "Escape" || !open) return;
    event.stopPropagation();
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }}>
    <button ref={trigger} type="button" className="more-plants-trigger" aria-expanded={open} aria-controls={id}
      onClick={() => setOpen((value) => !value)}>
      More plants <Plus size={16} aria-hidden="true" />
    </button>
    <div className="more-plants-panel">
      <DisclosurePanel id={id} open={open}>
        <div className="more-plants-copy">
          <strong>{supportedPlantCount} species to discover.</strong>
          <p>{context === "map"
            ? `This map features sourced records for ${pair}. Records for more plants will arrive with the full catalog.`
            : `${pair} give you a first look. The app’s planned catalog covers ${supportedPlantCount} selected Philippine medicinal plant species.`}</p>
          {children}
        </div>
      </DisclosurePanel>
    </div>
  </div>;
}

function LiveMorePlants({ context, children }: { context: "map" | "catalog"; children: ReactNode }) {
  const { data } = usePublic<{ data: PlantCard[] }>("/plants?limit=2");
  const names = (data?.data ?? []).map(plantName);
  return <MorePlantsView context={context} names={names}>{children}</MorePlantsView>;
}

export function MorePlants({ context, featuredNames, children }: { context: "map" | "catalog"; featuredNames?: string[]; children: ReactNode }) {
  if (featuredNames !== undefined) {
    return <MorePlantsView context={context} names={featuredNames}>{children}</MorePlantsView>;
  }
  if (apiMode) {
    return <LiveMorePlants context={context}>{children}</LiveMorePlants>;
  }
  return <MorePlantsView context={context}>{children}</MorePlantsView>;
}
