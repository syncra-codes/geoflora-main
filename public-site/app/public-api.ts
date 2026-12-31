// The public API, used when the site is built with NEXT_PUBLIC_API_URL. Without it the site shows its built-in preview.
export const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
export const apiMode = apiBase !== "";

export type PlantCard = {
  slug: string; englishName?: string; tagalogName?: string; scientificName?: string; family?: string;
  summary?: string; partsUsed?: string[]; isToxic?: boolean; thumbUrl?: string;
};
export type PlantSource = {
  title: string; author?: string; year?: number; urlOrRef?: string; sections: string[]; locators?: string[];
};
export type PlantDetail = PlantCard & {
  localNames?: string[]; scientificSynonyms?: string[]; description?: string; habitat?: string; season?: string;
  cultivation?: Record<string, string>; reportedUses?: string; preparationNotes?: string; toxicParts?: string[];
  toxicWarningText?: string; cautions?: string; imageUrl?: string; imageCredit?: string; imageLicense?: string;
  sources: PlantSource[];
};

export const plantName = (plant: PlantCard) =>
  plant.tagalogName || plant.englishName || plant.scientificName || "Unnamed plant";
export const media = (url: string) => `${apiBase}${url}`;

export const CARE_LABELS: ReadonlyArray<readonly [string, string]> = [
  ["planting", "How to plant"],
  ["light", "Sunlight"],
  ["water", "Watering"],
  ["soil", "Soil"],
  ["maintenance", "Care & maintenance"],
  ["pests", "Pests & diseases"],
  ["harvest", "Harvesting"],
  ["leaves", "Leaves"],
  ["fruit", "Fruit"],
];

export function careItems(cultivation?: Record<string, string>) {
  if (!cultivation) return [];
  return CARE_LABELS
    .map(([key, label]) => ({ key, label, value: (cultivation[key] ?? "").trim() }))
    .filter((item) => item.value !== "");
}

export function featuredPlantsText(names?: string[]): string {
  const clean = (names ?? []).map((name) => name.trim()).filter(Boolean);
  if (clean.length >= 2) return `${clean[0]} and ${clean[1]}`;
  if (clean.length === 1) return clean[0];
  return "Plant A and Plant B";
}

export function safeHref(url?: string): string | null {
  if (typeof url !== "string") return null;
  const value = url.trim();
  return /^https?:\/\//i.test(value) ? value : null;
}

export async function getPublic<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${apiBase}/api/public${path}`, { signal });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    const message = body?.error?.message || `The server answered ${response.status}.`;
    throw Object.assign(new Error(message), { status: response.status });
  }
  return response.json() as Promise<T>;
}
