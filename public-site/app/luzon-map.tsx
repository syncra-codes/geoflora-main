"use client";

import { ArrowUpRight, ChevronDown, Compass, Minus, Plus, Search } from "lucide-react";
import Link from "next/link";
import { memo, useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { supportedPlantCount } from "./landing-content";
import { apiMode } from "./public-api";
import { loadAtlas } from "./atlas-load";
import type { Atlas, Occurrences as OccurrenceSummary, Province, Snapshot } from "./atlas-data";
import { DisclosurePanel } from "./disclosure";
import { MorePlants } from "./more-plants";

const width = 640;
const height = 560;
const initialCamera = { zoom: 1, x: width / 2, y: height / 2 };
const iNaturalistDataset = "50c9509d-22c7-4a22-a47d-8c48425ef4a7";
const sourceOptions = [
  { id: "all", name: "All sources" },
  { id: "observations", name: "iNaturalist observations" },
  { id: "herbaria", name: "Herbarium records" },
] as const;
type SourceFilter = (typeof sourceOptions)[number]["id"];

function total(records: OccurrenceSummary[]) {
  return records.reduce((sum, record) => sum + Object.values(record.years).reduce((a, b) => a + b, 0), 0);
}

function recordsFor(province: Province, filter: string, sourceFilter: SourceFilter) {
  return province.records.filter((record) => {
    if (filter !== "all" && record.species !== filter) return false;
    if (sourceFilter === "all") return true;
    const isObservation = record.dataset === iNaturalistDataset || record.dataset === "iNaturalist";
    return sourceFilter === "observations" ? isObservation : !isObservation;
  });
}

function constrain({ zoom, x, y }: typeof initialCamera) {
  const halfWidth = width / (2 * zoom);
  const halfHeight = height / (2 * zoom);
  return {
    zoom,
    x: Math.max(halfWidth, Math.min(width - halfWidth, x)),
    y: Math.max(halfHeight, Math.min(height - halfHeight, y)),
  };
}

function focusLuzon({ left, top, right, bottom }: Snapshot["coverage"]) {
  return constrain({
    zoom: Math.min(width / (right - left + 74), height / (bottom - top + 72)),
    x: (left + right) / 2,
    y: (top + bottom) / 2,
  });
}

const ProvinceShapes = memo(function ProvinceShapes({ provinces, filter, sourceFilter, selection }: {
  provinces: Province[];
  filter: string;
  sourceFilter: SourceFilter;
  selection: string;
}) {
  return provinces.map((province) => {
    const count = total(recordsFor(province, filter, sourceFilter));
    const level = count >= 4 ? 3 : count >= 2 ? 2 : count === 1 ? 1 : 0;
    return <path key={province.id} data-province={province.id} data-selected={province.id === selection} data-density={level}
      d={province.path} fillRule="evenodd" vectorEffect="non-scaling-stroke">
      <title>{province.name} · {count} {count === 1 ? "record" : "records"}</title>
    </path>;
  });
});

function ProvincePicker({ provinces, value, onChange }: {
  provinces: Province[];
  value: string;
  onChange: (id: string) => void;
}) {
  const id = useId();
  const picker = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = provinces.find(({ id }) => id === value);
  const matches = provinces.filter(({ name }) => name.toLowerCase().includes(query.trim().toLowerCase()));
  const close = (restoreFocus: boolean) => {
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    function dismiss(event: globalThis.PointerEvent) {
      if (event.target instanceof Node && !picker.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  return <div className="atlas-picker" ref={picker} onBlur={(event) => {
    if (open && event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) close(false);
  }} onKeyDown={(event) => {
    if (event.key === "Escape" && open) {
      event.stopPropagation();
      close(true);
    }
  }}>
    <button ref={trigger} className="disclosure-trigger" type="button" aria-expanded={open} aria-controls={id}
      onClick={() => { setQuery(""); setOpen((value) => !value); }}>
      <span>{current?.name ?? "Choose a province"}</span><ChevronDown size={17} aria-hidden="true" />
    </button>
    <DisclosurePanel id={id} open={open}>
      <div className="atlas-picker-content">
        <label className="atlas-search"><Search size={15} aria-hidden="true" />
          <span className="sr-only">Find a province</span>
          <input type="search" name="atlas-search" value={query} placeholder="Find a province…" onChange={(event) => setQuery(event.target.value)} />
        </label>
        <ul data-lenis-prevent-wheel>{matches.map(({ name, id }) => <li key={id}><button type="button" aria-pressed={id === value} onClick={() => {
          onChange(id);
          close(true);
        }}>{name}</button></li>)}</ul>
        {!matches.length && <p className="atlas-help" role="status">No provinces match your search.</p>}
      </div>
    </DisclosurePanel>
  </div>;
}

function ProvinceDetails({ province, snapshot, filter, sourceFilter, profileLinks }: {
  province: Province | undefined; snapshot: Atlas; filter: string; sourceFilter: SourceFilter; profileLinks: boolean;
}) {
  const records = province ? recordsFor(province, filter, sourceFilter) : [];
  const count = province ? total(records) : snapshot.provinces.reduce((sum, area) => sum + total(recordsFor(area, filter, sourceFilter)), 0);
  return <div className="atlas-details" aria-live="polite">
    <div className="atlas-record-heading" key={(province?.id ?? "luzon") + filter}>
      {profileLinks ? <h2>{province?.name ?? "Luzon"}</h2> : <h4>{province?.name ?? "Luzon"}</h4>}
      <p><strong>{count}</strong> {count === 1 ? "record" : "records"}</p>
    </div>
    {!province ? <p className="atlas-help">{count ? "Select a province on the map or use the province index for source records." : "No records match these filters."}</p> :
    records.length ? <ul className="atlas-sources" data-lenis-prevent-wheel>{records.map((record) => {
      const source = snapshot.sources[record.dataset];
      const plant = snapshot.plants.find((item) => item.id === record.species);
      return <li key={record.species + record.dataset + record.license}>
        <strong>{profileLinks && plant ? <Link href={apiMode ? `/plants/view?plant=${plant.id}` : `/plants/${plant.id}`}>{plant.name}</Link> : plant?.name}</strong>
        {source.url ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title} <ArrowUpRight size={13} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a> : <span>{source.title}</span>}
        <small>{[Object.entries(record.years).map(([year, count]) => `${year === "undefined" ? "Year not given" : year} (${count})`).join(" · "), record.license].filter(Boolean).join(" · ")}</small>
      </li>;
    })}</ul> : <p className="atlas-help">No sourced records for this selection.</p>}
  </div>;
}

export function LuzonMap({ view }: { view?: { plant: string; province: string } }) {
  const container = useRef<HTMLElement>(null);
  const plane = useRef<SVGGElement>(null);
  const drag = useRef<{ id: number; startX: number; startY: number; x: number; y: number; scale: number; moved: boolean } | null>(null);
  const [snapshot, setSnapshot] = useState<Atlas | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [chosen, setFilter] = useState(view?.plant ?? "all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [selection, setSelection] = useState(view?.province ?? "");
  const [camera, setCamera] = useState(initialCamera);
  const [dragging, setDragging] = useState(false);
  const startsInLuzon = Boolean(view);

  useEffect(() => {
    const controller = new AbortController();
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      loadAtlas(controller.signal)
        .then((data) => {
          setSnapshot(data);
          if (startsInLuzon) setCamera(focusLuzon(data.coverage));
        })
        .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    }, { rootMargin: "300px" });
    if (container.current) observer.observe(container.current);
    return () => { observer.disconnect(); controller.abort(); };
  }, [attempt, startsInLuzon]);

  const province = snapshot?.provinces.find(({ id }) => id === selection);
  const plants = snapshot?.plants ?? [];
  const filters = [{ id: "all", name: apiMode ? "All plants" : "Both examples" }, ...plants];
  // A plant named in the address that the map does not have shows everything.
  const filter = filters.some(({ id }) => id === chosen) ? chosen : "all";
  const zoom = (by: number) => setCamera((value) => {
    if (by > 0 && value.zoom === 1 && snapshot) return focusLuzon(snapshot.coverage);
    return constrain({ ...value, zoom: Math.max(1, Math.min(4, value.zoom + by)) });
  });

  function startDrag(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary || event.button !== 0 || camera.zoom === 1) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const matrix = plane.current ? new DOMMatrixReadOnly(getComputedStyle(plane.current).transform) : null;
    const zoom = matrix?.a ?? camera.zoom;
    const actualX = matrix ? (width / 2 - matrix.e) / zoom : camera.x;
    const actualY = matrix ? (height / 2 - matrix.f) / zoom : camera.y;
    const scale = Math.min(rect.width / width, rect.height / height) * zoom;
    drag.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY,
      x: actualX, y: actualY, scale, moved: false };
    setDragging(true);
    setCamera({ zoom, x: actualX, y: actualY });
  }

  function moveDrag(event: PointerEvent<SVGSVGElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;
    if (!current.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      current.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setCamera((value) => constrain({ ...value, x: current.x - dx / current.scale, y: current.y - dy / current.scale }));
  }

  function finishDrag(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  const overview = camera.zoom === 1;
  const transform = `translate(${width / 2 - camera.x * camera.zoom}px, ${height / 2 - camera.y * camera.zoom}px) scale(${camera.zoom})`;
  return (
    <figure className="atlas" ref={container} aria-label="Philippines map with Luzon plant records">
      <div className="atlas-body">
        <div className="atlas-stage" data-zoomed={!overview} data-dragging={dragging} aria-busy={!snapshot && !failed}>
          <div className="atlas-mode" role="group" aria-label="Map view">
            <button type="button" aria-pressed={overview} disabled={!snapshot} onClick={() => setCamera(initialCamera)}>Philippines</button>
            <button type="button" aria-pressed={!overview} disabled={!snapshot} onClick={() => { if (snapshot) setCamera(focusLuzon(snapshot.coverage)); }}>Luzon</button>
          </div>
          {snapshot ? <>
            <svg className="atlas-drawing" aria-hidden="true"
              viewBox={`0 0 ${width} ${height}`}
              onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={finishDrag} onPointerLeave={finishDrag} onLostPointerCapture={finishDrag}
              onClick={(event) => {
                const id = (event.target as Element).closest("[data-province]")?.getAttribute("data-province");
                if (id) setSelection(id);
              }}>
              <g className="atlas-grid"><path d="M0 80H640 M0 160H640 M0 240H640 M0 320H640 M0 400H640 M0 480H640 M80 0V560 M160 0V560 M240 0V560 M320 0V560 M400 0V560 M480 0V560 M560 0V560" /></g>
              <g className="atlas-plane" ref={plane} style={{ transform }}>
                <path className="atlas-context" d={snapshot.outline} fillRule="evenodd" vectorEffect="non-scaling-stroke" />
                <ProvinceShapes provinces={snapshot.provinces} filter={filter} sourceFilter={sourceFilter} selection={selection} />
                {snapshot.pins.filter((pin) => filter === "all" || pin.species === filter).map((pin, index) =>
                  <circle key={index} className="atlas-pin" vectorEffect="non-scaling-stroke" data-province={pin.provinceCode} cx={pin.x} cy={pin.y} r={6 / camera.zoom}>
                    <title>{pin.label}</title>
                  </circle>)}
              </g>
              <g className="atlas-annotations">
                <path d="M196 186h31l25-26" />
                <text x="192" y="181" textAnchor="end">Luzon</text>
                <text x="474" y="342">Visayas</text>
                <text x="492" y="451">Mindanao</text>
              </g>
            </svg>
            <div className="atlas-compass" aria-hidden="true"><span>N</span><Compass size={20} strokeWidth={1.25} /></div>
            <div className="atlas-zoom" role="group" aria-label="Map zoom">
              <button type="button" aria-label="Zoom in" disabled={camera.zoom === 4} onClick={() => zoom(.75)}><Plus size={18} aria-hidden="true" /></button>
              <button type="button" aria-label="Zoom out" disabled={overview} onClick={() => zoom(-.75)}><Minus size={18} aria-hidden="true" /></button>
            </div>
          </> : <div className="atlas-message">
            {failed ? <><p>The map couldn’t load.</p><button type="button" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Try again</button></> : <p>Loading Luzon records…</p>}
          </div>}
        </div>
        <div className="atlas-panel">
          <div className="atlas-panel-intro">
            <p className="atlas-panel-label">{apiMode ? "Published records" : "Map preview"}</p>
            <p>{!apiMode ? `${plants.length} of ${supportedPlantCount} species featured`
              : !snapshot ? "Loading…" : plants.length ? `${plants.length} ${plants.length === 1 ? "plant" : "plants"} published` : "Nothing is published yet."}</p>
          </div>
          <div className="atlas-filters" role="group" aria-label="Filter records by plant">
            {apiMode ? <label className="atlas-source-filter"><span>Plant</span>
              <select value={filter} disabled={!snapshot} onChange={(event) => setFilter(event.target.value)}>
                {filters.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label> : <>
              {filters.map(({ id, name }) => <button key={id} type="button" aria-pressed={filter === id}
                disabled={!snapshot} onClick={() => setFilter(id)}>{name}</button>)}
              <MorePlants context="map">
                {startsInLuzon
                  ? <Link className="text-link" href="/plants">Browse the plant catalog <ArrowUpRight size={16} aria-hidden="true" /></Link>
                  : <a className="text-link" href="#plant-catalog">See the catalog preview <ArrowUpRight size={16} aria-hidden="true" /></a>}
              </MorePlants>
            </>}
          </div>
          {startsInLuzon && !apiMode && <label className="atlas-source-filter"><span>Record source</span>
            <select value={sourceFilter} disabled={!snapshot} onChange={(event) => {
              const next = sourceOptions.find(({ id }) => id === event.target.value);
              if (next) setSourceFilter(next.id);
            }}>
              {sourceOptions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>}
          {snapshot && <>
            <ProvincePicker provinces={snapshot.provinces} value={province?.id ?? ""} onChange={setSelection} />
            <ProvinceDetails province={province} snapshot={snapshot} filter={filter} sourceFilter={sourceFilter} profileLinks={startsInLuzon} />
          </>}
          <div className="atlas-legend">
            <strong>Records per province</strong>
            <ul>{["None", "1", "2–3", "4+"].map((label, index) =>
              <li key={label}><i data-density={index} />{label}</li>)}</ul>
          </div>
        </div>
      </div>
      <figcaption><span>{apiMode ? "Luzon records from the published catalog." : "Luzon records for Lagundi and Tawa-tawa."}</span><span>
        {!apiMode && <><a href="https://www.gbif.org/" target="_blank" rel="noopener noreferrer">GBIF occurrence sources<span className="sr-only"> (opens in a new tab)</span></a> · </>}<a href="https://www.naturalearthdata.com/downloads/10m-cultural-vectors/" target="_blank" rel="noopener noreferrer">Natural Earth boundaries<span className="sr-only"> (opens in a new tab)</span></a>
      </span></figcaption>
    </figure>
  );
}
