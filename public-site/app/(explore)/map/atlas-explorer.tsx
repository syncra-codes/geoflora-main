"use client";

import { useSearchParams } from "next/navigation";
import { LuzonMap } from "../../luzon-map";

export function AtlasExplorer() {
  const params = useSearchParams();
  const plant = params.get("plant") ?? "all";
  const province = params.get("province") ?? "";
  return <LuzonMap key={JSON.stringify([plant, province])} view={{ plant, province }} />;
}
