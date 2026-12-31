export type InformationSection = { title: string; text: string; pending?: boolean };
export type InformationPage = { title: string; lead: string; sections: InformationSection[] };

export const informationPages: Record<string, InformationPage> = {
  about: {
    title: "About GeoFlora.",
    lead: "Preserving knowledge of Philippine medicinal plants, one documented profile at a time.",
    sections: [
      { title: "Made by Syncra", text: "GeoFlora is a capstone project by Syncra. The team is building a leaf identification app, a reviewed plant catalog, and a map of documented distribution in Luzon." },
      { title: "Our purpose", text: "The project aims to document and preserve knowledge of 10+ selected Philippine medicinal plant species through cited traditional-use reports, safety information, and province-level records." },
      { title: "Institution credit", text: "Placeholder · The institution’s name and approved credit will be added after confirmation.", pending: true },
    ],
  },
  sources: {
    title: "Sources and credits.",
    lead: "Follow the sources behind the project and this website’s plant records.",
    sections: [
      { title: "PhilMedic", text: "The PhilMedic dataset defines the project’s 10+ species identification scope." },
      { title: "Distribution records", text: "The landing map credits GBIF occurrence datasets from Naturalis Biodiversity Center, iNaturalist Research-grade Observations, the WELT Herbarium at Museum of New Zealand Te Papa Tongarewa, and the University of Vermont Pringle Herbarium. Select a province on the landing map to open the dataset citation and observation years." },
      { title: "Geography and imagery", text: "Country and province boundaries come from Natural Earth. The botanical artwork on this landing page is generated imagery used for illustration." },
      { title: "Plant profile citations", text: "Placeholder · The full bibliography, plant-image approvals, and final profile citations are awaiting verification.", pending: true },
    ],
  },
  support: {
    title: "Support and feedback.",
    lead: "Questions, corrections, and app feedback.",
    sections: [
      { title: "Contact Syncra", text: "Placeholder · The official support email or feedback destination is awaiting confirmation.", pending: true },
    ],
  },
  privacy: {
    title: "Privacy policy.",
    lead: "The approved privacy policy will be published here.",
    sections: [
      { title: "Policy awaiting verification", text: "Placeholder · Policy content, data-handling details, and the effective date are awaiting review and approval.", pending: true },
    ],
  },
  "get-the-app": {
    title: "GeoFlora on your phone.",
    lead: "Leaf identification, plant profiles, and documented records from Luzon. Coming soon.",
    sections: [
      { title: "Release details", text: "Placeholder · Store availability, release dates, and install links will be added after confirmation.", pending: true },
    ],
  },
  "review-process": {
    title: "How content is reviewed.",
    lead: "Documented sources and qualified review are part of GeoFlora’s planned publication workflow.",
    sections: [
      { title: "Prepare an entry", text: "The project plan calls for an administrator to prepare plant names, cited reports of traditional use, and safety information. Distribution records carry a source and observation year." },
      { title: "Check sources and findings", text: "Under the planned workflow, a qualified verifier reviews entries before publication. Community sightings can be marked as verified after a qualified professional checks them." },
      { title: "Publish the reviewed version", text: "The planned public catalog shows the live version once it is published. The website’s current preview uses public occurrence datasets for two plants." },
      { title: "Reviewer credits", text: "Placeholder · Reviewer names and credentials are awaiting confirmation.", pending: true },
    ],
  },
  future: {
    title: "What’s next.",
    lead: "Follow GeoFlora as the project develops.",
    sections: [
      { title: "Project updates", text: "Placeholder · Confirmed release milestones and future plans will be published here.", pending: true },
    ],
  },
};
