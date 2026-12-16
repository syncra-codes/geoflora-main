"""Generate the local map snapshot from Natural Earth and openly licensed GBIF data."""

import json
import math
import sys
from collections import defaultdict
from datetime import date
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

EARTH = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/"
    "geojson/ne_10m_admin_1_states_provinces.geojson"
)
COUNTRIES = EARTH.replace("admin_1_states_provinces", "admin_0_countries")
MAP_WIDTH, MAP_HEIGHT = 640, 560
API = "https://api.gbif.org/v1"
SPECIES = {"lagundi": 2925564, "tawa-tawa": 3068937}
LICENSES = {"CC0_1_0": "CC0 1.0", "CC_BY_4_0": "CC BY 4.0"}
AUTOMATIC_DATASET = "14d5676a-2c54-4f94-9023-1e8dcd822aa0"
LUZON = ("Ilocos", "Cagayan Valley", "Central Luzon", "CALABARZON", "MIMAROPA",
         "Bicol", "Cordillera", "National Capital Region")
NAMES = {"PH-MNL": "Metro Manila (NCR)", "PH-MDR": "Oriental Mindoro",
         "PH-MDC": "Occidental Mindoro"}
SOUTHWEST_ISLANDS = {"PH-PLW", "PH-MDC", "PH-MDR", "PH-ROM", "PH-MAD"}


def fetch(url, **params):
    if params:
        url += "?" + urlencode(params)
    with urlopen(Request(url, headers={"User-Agent": "GeoFlora-Syncra/1.0"}), timeout=45) as response:
        return json.load(response)


def polygons(geometry):
    if geometry["type"] == "Polygon":
        return [geometry["coordinates"]]
    return geometry["coordinates"]


def inside_ring(x, y, ring):
    inside = False
    for (ax, ay), (bx, by) in zip(ring, ring[1:]):
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
            inside = not inside
    return inside


def extent(points):
    return (min(p[0] for p in points), min(p[1] for p in points),
            max(p[0] for p in points), max(p[1] for p in points))


def locate(record, areas):
    x, y = record["decimalLongitude"], record["decimalLatitude"]
    for code, (left, bottom, right, top), polygon in areas:
        if left <= x <= right and bottom <= y <= top:
            if inside_ring(x, y, polygon[0]) and not any(inside_ring(x, y, ring) for ring in polygon[1:]):
                return code
    return None


def open_records(taxon, license_id):
    offset = 0
    while True:
        page = fetch(f"{API}/occurrence/search", taxonKey=taxon, country="PH", limit=300,
                     offset=offset, hasCoordinate="true", hasGeospatialIssue="false",
                     occurrenceStatus="PRESENT", license=license_id)
        yield from page["results"]
        if page["endOfRecords"]:
            return
        offset += len(page["results"])


def geometry():
    shapes = defaultdict(list)
    names = NAMES.copy()
    for feature in fetch(EARTH)["features"]:
        properties = feature["properties"]
        if properties.get("adm0_a3") != "PHL":
            continue
        if not (properties.get("region") or "").startswith(LUZON):
            continue
        code = properties["iso_3166_2"]
        label = properties["name"]
        if properties.get("type_en") == "Province" or code not in names:
            names[code] = NAMES.get(code, label)
        shapes[code].extend(polygons(feature["geometry"]))

    areas = [(code, extent(polygon[0]), polygon)
             for code, parts in shapes.items() for polygon in parts]
    if len(shapes) < 30:
        raise RuntimeError("Natural Earth returned incomplete Luzon boundaries.")

    country = next(feature for feature in fetch(COUNTRIES)["features"]
                   if feature["properties"].get("ADMIN") == "Philippines")
    coast = polygons(country["geometry"])
    west, south, east, north = extent([point for polygon in coast for point in polygon[0]])
    aspect = math.cos(math.radians(13))
    scale = min((MAP_WIDTH - 90) / ((east - west) * aspect), (MAP_HEIGHT - 55) / (north - south))
    scale_x = scale * aspect
    left = (MAP_WIDTH - (east - west) * scale_x) / 2
    top = (MAP_HEIGHT - (north - south) * scale) / 2

    def projected(point):
        return (round(left + (point[0] - west) * scale_x, 1),
                round(top + (north - point[1]) * scale, 1))

    def make_path(polygon):
        rings = []
        for ring in polygon:
            points = list(dict.fromkeys(projected(point) for point in ring[:-1]))
            if len(points) >= 3:
                rings.append("M" + "L".join(f"{x:g},{y:g}" for x, y in points) + "Z")
        return "".join(rings)

    # The closer view frames the main Luzon arc. The national view retains all coverage.
    bounds = extent([projected(point) for code, _, p in areas if code not in SOUTHWEST_ISLANDS
                     for point in p[0]])
    coverage = {"left": bounds[0], "top": bounds[1], "right": bounds[2], "bottom": bounds[3]}
    outline = "".join(make_path(polygon) for polygon in coast)
    provinces = [{"id": code, "name": names[code], "path": "".join(make_path(p) for p in shapes[code])}
                 for code in sorted(shapes, key=names.__getitem__)]
    return {"outline": outline, "coverage": coverage, "provinces": provinces}, areas


def build(geometry_only=False):
    target = Path(__file__).resolve().parents[1] / "public" / "luzon-province-records.json"
    atlas, areas = geometry()
    if geometry_only:
        previous = json.loads(target.read_text(encoding="utf8"))
        prior = {province["id"]: province["records"] for province in previous["provinces"]}
        if {province["id"] for province in atlas["provinces"]} != prior.keys():
            raise RuntimeError("The map geometry no longer matches the recorded province set.")
        for province in atlas["provinces"]:
            province["records"] = prior[province["id"]]
        result = {"accessed": previous["accessed"], "sources": previous["sources"], **atlas}
        target.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
        print(f"Updated national geometry with {len(prior)} existing Luzon areas.")
        return

    grouped = defaultdict(lambda: defaultdict(lambda: defaultdict(set)))
    for species, taxon in SPECIES.items():
        seen = set()
        for license_id, license_name in LICENSES.items():
            for record in open_records(taxon, license_id):
                year = record.get("year")
                if record.get("speciesKey") != taxon or not year:
                    continue
                if record.get("datasetKey") == AUTOMATIC_DATASET:
                    continue
                if (record.get("coordinateUncertaintyInMeters") or 0) > 20000:
                    continue
                code = locate(record, areas)
                if not code:
                    continue
                key = record.get("occurrenceID") or str(record["key"])
                if key in seen:
                    continue
                seen.add(key)
                grouped[code][(species, record["datasetKey"], license_name)][year].add(key)

    dataset_ids = {key for groups in grouped.values() for _, key, _ in groups}
    citations = {}
    for key in sorted(dataset_ids):
        dataset = fetch(f"{API}/dataset/{key}")
        citations[key] = {"title": dataset["title"], "url": f"https://www.gbif.org/dataset/{key}"}

    provinces = atlas["provinces"]
    for province in provinces:
        rows = []
        for (species, key, license_name), years in sorted(grouped[province["id"]].items()):
            rows.append({"species": species, "dataset": key, "license": license_name,
                         "years": {year: len(keys) for year, keys in sorted(years.items())}})
        province["records"] = rows
    count = sum(sum(row["years"].values()) for p in provinces for row in p["records"])
    if not count or {row["species"] for p in provinces for row in p["records"]} != SPECIES.keys():
        raise RuntimeError("The GBIF snapshot does not cover both preview species.")
    result = {"accessed": date.today().isoformat(), "sources": citations, **atlas}
    target.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
    print(f"Saved {count} records aggregated across {len(provinces)} areas and {len(citations)} sources.")


if __name__ == "__main__":
    build("--geometry-only" in sys.argv)
