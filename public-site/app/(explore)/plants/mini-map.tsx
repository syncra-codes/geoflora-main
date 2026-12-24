"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { recordedFor, type Atlas } from "../../atlas-data";
import { loadAtlas } from "../../atlas-load";

// A still picture of where one plant is recorded. The whole picture opens the full map.
export function MiniMap({ plant, name }: { plant: string; name: string }) {
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    loadAtlas(controller.signal).then(setAtlas, () => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);

  if (failed) return <p>The preview map couldn’t load.</p>;
  if (!atlas) return <p role="status">Loading the preview map…</p>;

  const { left, top, right, bottom } = atlas.coverage;
  const { provinces, pins } = recordedFor(atlas, plant);
  return <figure className="mini-map">
    <Link href={`/map?plant=${plant}`} aria-label={`Open the full map for ${name}`}>
      <svg viewBox={`${left - 12} ${top - 6} ${right - left + 24} ${bottom - top + 12}`} aria-hidden="true">
        {atlas.provinces.map((province) => <path key={province.id} d={province.path} data-recorded={provinces.has(province.id)} />)}
        {pins.map((pin, index) => <circle key={index} cx={pin.x} cy={pin.y} r={(right - left) / 70} />)}
      </svg>
    </Link>
    <figcaption>{provinces.size
      ? `${name} is recorded in ${provinces.size} Luzon ${provinces.size === 1 ? "area" : "areas"}.`
      : "No Luzon record yet."} Select the map to open it.</figcaption>
  </figure>;
}