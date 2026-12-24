import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { supportedPlantCount } from "./landing-content";
import { apiMode } from "./public-api";
import { CatalogPreview } from "./catalog-preview";
import { LuzonMap } from "./luzon-map";

export function Features() {
  return (
    <section id="features" className="section features" data-header-tone="light" aria-labelledby="features-title">
      <div className="container">
        <div className="section-intro feature-intro" data-reveal>
          <p className="section-label">Features</p>
          <h2 id="features-title">Know the plant behind the leaf.</h2>
          <p>Go from a leaf photo to a suggested name, a reviewed profile, and records of where the plant has been found.</p>
        </div>
        <article className="feature-story leaf-story" data-reveal>
          <figure className="leaf-art">
            <Image src="/images/woodland-mobile.webp" alt="" fill sizes="(max-width: 760px) 91vw, 50vw" />
            <div className="feature-reticle" aria-hidden="true"><i /><i /><i /><i /></div>
          </figure>
          <div className="feature-story-copy">
            <h3>Leaf scanner</h3>
            <p>Photograph a leaf in the GeoFlora app to get a suggested match from {supportedPlantCount} supported species. The interactive scan above features Lagundi and Tawa-tawa as examples.</p>
            <a className="text-link" href="#scan-demo">See the scan demo <ArrowUpRight size={17} aria-hidden="true" /></a>
          </div>
        </article>
        <article id="distribution-map" className="map-story">
          <div className="feature-story-copy">
            <p className="section-label">Province-level records</p>
            <h3>Luzon distribution map</h3>
            <p>{apiMode ? "Explore the published records. Select a Luzon province to see sources and observation years." : "Explore public records for two featured plants. Select a Luzon province to see sources and observation years."}</p>
          </div>
          <LuzonMap />
        </article>
        <article id="plant-catalog" className="catalog-story">
          <div className="catalog-intro" data-reveal>
            <div>
              <h3>Reviewed plant catalog</h3>
            </div>
            <div>
              <p>The app’s {supportedPlantCount}-species catalog brings together local and scientific names, sourced reports of traditional uses, and safety warnings. Selected content is designed to stay available on a weak connection.</p>
            </div>
          </div>
          <CatalogPreview />
        </article>
      </div>
    </section>
  );
}
