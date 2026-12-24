// One shape for the map, whether its records are the built-in preview or come from the API.
export type Occurrences = { species: string; dataset: string; license?: string; years: Record<string, number> };
export type Province = { id: string; name: string; path: string; records: Occurrences[] };
export type Snapshot = {
  accessed: string;
  outline: string;
  coverage: { left: number; top: number; right: number; bottom: number };
  sources: Record<string, { title: string; url: string }>;
  provinces: Province[];
};
export type Pin = { x: number; y: number; species: string; provinceCode: string; label: string };
export type Atlas = Snapshot & { plants: { id: string; name: string }[]; pins: Pin[] };

export type ApiSummary = Pick<Snapshot, "accessed" | "sources"> & { provinces: { id: string; records: Occurrences[] }[] };
export type ApiPin = {
  location: { coordinates: number[] };
  plantSlug: string;
  provinceCode: string;
  sourceLabel?: string;
  observationYear?: number;
  verificationFlag?: string;
};
type ApiPlant = { slug: string; tagalogName?: string; englishName?: string; scientificName?: string };

// The projection scripts/build-luzon-map.py drew the outlines with.
export const project = (longitude: number, latitude: number) =>
  ({ x: -3319.0755 + longitude * 29.88053, y: 675.2862 - latitude * 30.66824 });

// The outlines stay from the built-in file. Everything recorded on them comes from the API.
export function liveAtlas(geometry: Snapshot, summary: ApiSummary, pins: ApiPin[], plants: ApiPlant[]): Atlas {
  const records = new Map(summary.provinces.map((province) => [province.id, province.records]));
  return {
    ...geometry,
    accessed: summary.accessed,
    sources: summary.sources,
    provinces: geometry.provinces.map((province) => ({ ...province, records: records.get(province.id) ?? [] })),
    plants: plants.map((plant) => ({
      id: plant.slug, name: plant.tagalogName || plant.englishName || plant.scientificName || plant.slug,
    })),
    pins: pins.map((pin) => ({
      ...project(pin.location.coordinates[0], pin.location.coordinates[1]),
      species: pin.plantSlug,
      provinceCode: pin.provinceCode,
      label: [pin.sourceLabel, pin.observationYear, pin.verificationFlag === "verified" ? "verified" : ""]
        .filter(Boolean).join(" · "),
    })),
  };
}
// What one plant's preview map marks.
export function recordedFor(atlas: Atlas, plant: string) {
  return {
    provinces: new Set(atlas.provinces
      .filter((province) => province.records.some((record) => record.species === plant))
      .map((province) => province.id)),
    pins: atlas.pins.filter((pin) => pin.species === plant),
  };
}