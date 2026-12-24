import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Suspense } from "react";
import { ExploreFrame, ExploreHeading } from "../explore-frame";
import { AtlasExplorer } from "./atlas-explorer";
import { apiMode } from "../../public-api";

export const metadata: Metadata = { title: "Luzon plant atlas | GeoFlora" };

export default function MapPage() {
  return <ExploreFrame>
    <ExploreHeading title="Luzon plant atlas.">{apiMode ? "Each point is one published record. Choose a province to see its sources and years."
      : "Choose a province to see where Lagundi and Tawa-tawa have been recorded, with the source and year of each observation."}</ExploreHeading>
    <Suspense fallback={<div className="explore-map-loading" role="status">Loading Luzon records…</div>}><AtlasExplorer /></Suspense>
    <p className="explore-note">Shading reflects record counts. Counts describe the available records and cannot tell you how abundant a plant is.</p>
    <Link className="text-link" href="/scan">Scan a leaf in the app <ArrowUpRight size={17} aria-hidden="true" /></Link>
  </ExploreFrame>;
}
