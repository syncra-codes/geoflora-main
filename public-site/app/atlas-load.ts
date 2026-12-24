// What the map draws: the outlines, what was recorded on them, and the plants that can be chosen.
import { liveAtlas, type ApiPin, type ApiSummary, type Atlas, type Snapshot } from "./atlas-data";
import { plants } from "./landing-content";
import { apiMode, getPublic, type PlantCard } from "./public-api";

export async function loadAtlas(signal: AbortSignal): Promise<Atlas> {
  const response = await fetch("/luzon-province-records.json", { signal });
  if (!response.ok) throw new Error("Map data unavailable");
  const geometry = await response.json() as Snapshot;
  if (!apiMode) return { ...geometry, plants: plants.map(({ id, name }) => ({ id, name })), pins: [] };

  const [summary, pins, catalog] = await Promise.all([
    getPublic<ApiSummary>("/map/provinces", signal),
    getPublic<{ data: ApiPin[] }>("/map/pins", signal),
    getPublic<{ data: PlantCard[] }>("/plants?limit=100", signal),
  ]);
  return liveAtlas(geometry, summary, pins.data, catalog.data);
}