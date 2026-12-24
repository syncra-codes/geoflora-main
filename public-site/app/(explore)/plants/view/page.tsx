import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Suspense } from "react";
import { ExploreFrame } from "../../explore-frame";
import { LivePlant } from "./live-plant";

export const metadata: Metadata = { title: "Plant profile | GeoFlora" };

// One page for every published plant, filled in by the browser: the static export cannot know the slugs.
export default function PlantViewPage() {
  return <ExploreFrame>
    <Link href="/plants" className="information-back"><ArrowLeft size={17} aria-hidden="true" />Back to the catalog</Link>
    <Suspense fallback={<p role="status">Loading the plant…</p>}><LivePlant /></Suspense>
    <p className="explore-note">GeoFlora is for education only. Get qualified advice before using a medicinal plant.</p>
  </ExploreFrame>;
}