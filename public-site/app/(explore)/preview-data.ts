import snapshot from "../../public/luzon-province-records.json";
import { plants } from "../landing-content";

export const philMedicUrl = "https://doi.org/10.17632/tsvdyhbphs.1";

const englishNames = { lagundi: "Five-leaved chaste tree", "tawa-tawa": "Asthma plant" } as const;

export const previewPlants = plants.map((plant) => {
  const provinces = snapshot.provinces.flatMap((province) => {
    const records = province.records.filter(({ species }) => species === plant.id);
    return records.length ? [{ id: province.id, name: province.name, records }] : [];
  });
  return { ...plant, english: englishNames[plant.id], illustration: `/images/field-guide-${plant.id}.webp`, provinces };
});

export const sourceDatasets: Record<string, { title: string; url: string }> = snapshot.sources;
