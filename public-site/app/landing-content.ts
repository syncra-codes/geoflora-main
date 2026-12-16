export const supportedPlantCount = 40;

export const plants = [
  { name: "Lagundi", scientific: "Vitex negundo", image: "/images/lagundi.webp", id: "lagundi" },
  { name: "Tawa-tawa", scientific: "Euphorbia hirta", image: "/images/tawa-tawa.webp", id: "tawa-tawa" },
] as const;

export const steps = [
  { title: "Photograph a leaf", text: "Frame a single leaf in good light so the app can see its shape and details." },
  { title: "See a suggested match", text: "Compare the suggested species with the leaf in front of you." },
  { title: "Open its profile and map", text: "Read about the plant and explore its recorded locations in Luzon." },
];

export const faqs = [
  { question: "Which plants can I identify?", answer: `The app is designed to help identify ${supportedPlantCount} selected Philippine medicinal plant species. Lagundi and Tawa-tawa are the two examples featured on this page.` },
  { question: "What does the map show?", answer: "The map groups documented records by province in Luzon and gives their source and year. The landing preview uses public records for two plants. A past record does not guarantee the plant is still there." },
  { question: "Can I use GeoFlora with a weak connection?", answer: "The mobile app is designed to save selected catalog content on your phone. Loading new map information may require a connection." },
  { question: "What if the suggested match looks wrong?", answer: "Try another clear photo of a single leaf in even light. Compare the result with the reviewed profile and ask someone qualified to identify the plant if you are still unsure." },
  { question: "What can GeoFlora tell me about traditional uses?", answer: "GeoFlora is an educational reference. A profile can document how a plant has been used and flag safety concerns. A report of traditional use does not establish that a plant is effective or safe as a treatment." },
];

function publicUrl(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export const destinations = {
  android: publicUrl(process.env.GEOFLORA_ANDROID_URL),
  ios: publicUrl(process.env.GEOFLORA_IOS_URL),
  support: publicUrl(process.env.GEOFLORA_SUPPORT_URL),
  privacy: publicUrl(process.env.GEOFLORA_PRIVACY_URL),
  review: publicUrl(process.env.GEOFLORA_REVIEW_URL),
};
