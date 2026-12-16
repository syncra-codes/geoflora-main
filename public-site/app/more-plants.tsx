"use client";

import { Plus } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { DisclosurePanel } from "./disclosure";
import { supportedPlantCount } from "./landing-content";

export function MorePlants({ context, children }: { context: "map" | "catalog"; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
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
            ? "This map features sourced records for Lagundi and Tawa-tawa. Records for more plants will arrive with the full catalog."
            : "Lagundi and Tawa-tawa give you a first look. The app’s planned catalog covers 40 selected Philippine medicinal plant species."}</p>
          {children}
        </div>
      </DisclosurePanel>
    </div>
  </div>;
}
