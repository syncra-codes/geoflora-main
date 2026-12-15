"use client";

import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";

type Entry = { id: string; terms: string; card: ReactNode };

export function CatalogBrowser({ entries }: { entries: Entry[] }) {
  const [query, setQuery] = useState("");
  const terms = query.toLowerCase().trim().split(/\s+/);
  const matches = entries.filter((entry) => terms.every((term) => entry.terms.includes(term)));

  return <section aria-label="Featured plants">
    <div className="explore-catalog-tools">
      <label className="explore-search">
        <span>Search plants</span>
        <span><Search size={19} aria-hidden="true" /><input type="search" name="plant" value={query}
          autoComplete="off" placeholder="Try Lagundi or Euphorbia…" onChange={(event) => setQuery(event.target.value)} /></span>
      </label>
      <p role="status">{matches.length} {matches.length === 1 ? "plant" : "plants"} shown</p>
    </div>
    {matches.length ? <ul className="explore-plant-grid">{matches.map(({ id, card }) => <li key={id}>{card}</li>)}</ul> :
      <div className="explore-empty"><h2>No plants match your search.</h2>
        <button className="button button-dark" type="button" onClick={(event) => {
          event.currentTarget.closest("section")?.querySelector("input")?.focus();
          setQuery("");
        }}>Clear search</button>
      </div>}
  </section>;
}
