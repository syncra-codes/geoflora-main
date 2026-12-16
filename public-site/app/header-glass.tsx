"use client";

import { useEffect, useRef } from "react";

function makeLensField(width: number, height: number) {
  const mask = document.createElement("canvas");
  mask.width = Math.max(1, Math.round(width * .75));
  mask.height = Math.max(1, Math.round(height * .75));
  const context = mask.getContext("2d");
  if (!context) return null;
  const field = context.createImageData(mask.width, mask.height);
  const radius = mask.height / 2;
  const lip = radius * .58;
  for (let y = 0; y < mask.height; y++) {
    for (let x = 0; x < mask.width; x++) {
      const dx = x + .5 - Math.max(radius, Math.min(x + .5, mask.width - radius));
      const dy = y + .5 - radius;
      const distance = Math.hypot(dx, dy);
      const depth = radius - distance;
      // The neutral center passes through. The rounded edge bends incoming detail toward the capsule.
      const bend = depth > 0 && depth < lip
        ? Math.sin(Math.PI * Math.pow(depth / lip, .67)) * -.92
        : 0;
      const index = (y * mask.width + x) * 4;
      const direction = distance ? 127 * bend / distance : 0;
      field.data[index] = 128 + dx * direction;
      field.data[index + 1] = 128 + dy * direction;
      field.data[index + 2] = 128;
      field.data[index + 3] = 255;
    }
  }
  context.putImageData(field, 0, 0);
  return mask.toDataURL();
}

export function HeaderGlass({ compact }: { compact: boolean }) {
  const surface = useRef<HTMLSpanElement>(null);
  const image = useRef<SVGFEImageElement>(null);

  useEffect(() => {
    const layer = surface.current;
    const map = image.current;
    if (!compact || !layer || !map || !CSS.supports("backdrop-filter", 'url("#geoflora-header-lens")')) return;
    let timeout = 0;
    function paint() {
      if (!layer || !map) return;
      const { width, height } = layer.getBoundingClientRect();
      if (width < height || height < 1) return;
      const lens = makeLensField(width, height);
      if (!lens) return;
      map.setAttribute("href", lens);
      layer.dataset.refraction = "true";
    }
    const resize = new ResizeObserver(() => {
      clearTimeout(timeout);
      timeout = window.setTimeout(paint, 85);
    });
    paint();
    resize.observe(layer);
    return () => {
      clearTimeout(timeout);
      resize.disconnect();
      delete layer.dataset.refraction;
    };
  }, [compact]);

  return (
    <span ref={surface} className="nav-glass" aria-hidden="true">
      <svg width="0" height="0" className="glass-filter-defs" focusable="false" aria-hidden="true">
        <filter id="geoflora-header-lens" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage ref={image} result="curvedEdge" preserveAspectRatio="none" />
          <feDisplacementMap in="SourceGraphic" in2="curvedEdge" xChannelSelector="R" yChannelSelector="G" scale="36" />
        </filter>
      </svg>
    </span>
  );
}
