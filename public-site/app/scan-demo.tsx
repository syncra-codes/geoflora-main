"use client";

import Image from "next/image";
import { ScanLine } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { plants } from "./landing-content";
import { nearestPlant, plantDistance, plantLayout, stageImages, targetPoint, type Point } from "./scan-geometry";
import type { createScanner } from "./scan-engine";

type Engine = NonNullable<Awaited<ReturnType<typeof createScanner>>>;
const centerOf = (width: number, height: number) => ({ x: width / 2, y: height / 2 });
const ease = (from: number, to: number, amount: number) => Math.abs(to - from) < .002 ? to : from + (to - from) * amount;

export function ScanDemo() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const select = useRef<(index: number | null) => void>(() => {});
  const [result, setResult] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 1440, height: 900 });

  useEffect(() => {
    const frame = section.current;
    const output = canvas.current;
    if (!frame || !output) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false, loading = false, visible = false, unavailable = false;
    let engine: Engine | null = null;
    let frameId = 0, previous = 0;
    let width = frame.clientWidth, height = frame.clientHeight;
    let active: number | null = null, nearest: number | null = null, chosen: number | null = null;
    let client: Point | null = null, cursor: Point | null = null;
    let point = centerOf(width, height);
    let bearing: Point | null = null;
    const focus: [number, number] = [0, 0];

    function match(index: number | null) {
      if (active === index) return;
      active = index;
      setResult(index);
    }

    function schedule() {
      if (visible && width && height && !frameId && engine && !motion.matches) frameId = requestAnimationFrame(tick);
    }

    function tick(now: number) {
      frameId = 0;
      const elapsed = Math.min(previous ? now - previous : 16, 40);
      previous = now;
      let desired = centerOf(width, height);
      let aim: Point | null = null;
      if (cursor) {
        nearest = nearestPlant(cursor, width, height, nearest);
        aim = targetPoint(width, height, nearest);
        const distance = plantDistance(cursor, aim, width, height);
        const attraction = .48 * Math.max(0, 1 - distance / 1.65);
        desired = { x: cursor.x + (aim.x - cursor.x) * attraction, y: cursor.y + (aim.y - cursor.y) * attraction };
        match(distance <= (active === nearest ? 1.19 : .96) ? nearest : null);
      } else if (chosen !== null) {
        aim = targetPoint(width, height, chosen);
        const rest = centerOf(width, height);
        desired = { x: aim.x * .84 + rest.x * .16, y: aim.y };
      }
      const halfWidth = Math.min(height * .12, width * .19);
      const halfHeight = Math.min(height * .23, width * .37);
      desired.x = Math.max(halfWidth, Math.min(width - halfWidth, desired.x));
      desired.y = Math.max(halfHeight, Math.min(height - halfHeight, desired.y));
      const eased = 1 - Math.exp(-elapsed / (cursor ? 37 : chosen === null ? 155 : 103));
      point = { x: ease(point.x, desired.x, eased), y: ease(point.y, desired.y, eased) };
      const angleTarget = aim ?? point;
      bearing ??= point;
      const angleEase = 1 - Math.exp(-elapsed / 83);
      bearing = { x: ease(bearing.x, angleTarget.x, angleEase), y: ease(bearing.y, angleTarget.y, angleEase) };
      const focusEase = 1 - Math.exp(-elapsed / 118);
      focus[0] = ease(focus[0], active === 0 ? 1 : 0, focusEase);
      focus[1] = ease(focus[1], active === 1 ? 1 : 0, focusEase);
      engine?.render({ point, aim: bearing, result: active, focus });
      const moving = Math.hypot(point.x - desired.x, point.y - desired.y) > .12 ||
        Math.hypot(bearing.x - angleTarget.x, bearing.y - angleTarget.y) > .12;
      const focusing = Math.abs(focus[0] - Number(active === 0)) > .002 || Math.abs(focus[1] - Number(active === 1)) > .002;
      if (moving || focusing) schedule();
      else previous = 0;
    }

    function stopTracking() {
      client = null;
      cursor = null;
      nearest = null;
      frame?.classList.remove("is-tracking");
    }

    function reset() {
      stopTracking();
      chosen = null;
      match(null);
      schedule();
    }

    function syncPointer() {
      if (!client || !frame) return;
      const rect = frame.getBoundingClientRect();
      const x = client.x - rect.left;
      const y = client.y - rect.top;
      if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) {
        reset();
        return;
      }
      cursor = { x, y };
      schedule();
    }

    function onMove(event: PointerEvent) {
      if (!engine || !frame || !visible || motion.matches || event.pointerType !== "mouse" || frame.closest("[inert]")) return;
      if (!client && !(event.target instanceof Node && frame.contains(event.target))) return;
      client = { x: event.clientX, y: event.clientY };
      syncPointer();
      if (cursor) {
        chosen = null;
        frame.classList.add("is-tracking");
      }
    }

    function onWindowExit(event: PointerEvent) {
      if (client && event.relatedTarget === null) reset();
    }

    function onBlur() {
      if (client) reset();
    }

    function onLost(event: Event) {
      event.preventDefault();
      unavailable = true;
      engine?.dispose();
      engine = null;
      setReady(false);
      reset();
    }

    async function prepare() {
      if (loading || engine || disposed || unavailable || motion.matches) return;
      loading = true;
      try {
        const { createScanner } = await import("./scan-engine");
        if (disposed || motion.matches) return;
        const next = await createScanner(output!);
        if (disposed) { next?.dispose(); return; }
        if (!next) { unavailable = true; return; }
        engine = next;
        if (width && height) {
          engine.resize(width, height);
          engine.render({ point, aim: bearing, result: active, focus });
        }
        setReady(!motion.matches);
        schedule();
      } catch {
        unavailable = true;
      } finally {
        loading = false;
      }
    }

    const preload = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) void prepare(); }, { rootMargin: "240px" });
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) { void prepare(); schedule(); } else {
        cancelAnimationFrame(frameId);
        frameId = 0;
        previous = 0;
      }
    });
    const sizing = new ResizeObserver(() => {
      const nextWidth = frame.clientWidth;
      const nextHeight = frame.clientHeight;
      if (!nextWidth || !nextHeight) return;
      if (width && height) point = { x: point.x / width * nextWidth, y: point.y / height * nextHeight };
      else point = centerOf(nextWidth, nextHeight);
      width = nextWidth;
      height = nextHeight;
      bearing = null;
      setDimensions({ width, height });
      engine?.resize(width, height);
      syncPointer();
      schedule();
    });

    function changeMotion() {
      reset();
      if (motion.matches) {
        setReady(false);
        cancelAnimationFrame(frameId);
        frameId = 0;
      } else if (engine) {
        setReady(true);
        schedule();
      } else void prepare();
    }

    select.current = (index) => {
      stopTracking();
      chosen = index;
      match(index);
      schedule();
    };

    viewport.observe(frame);
    preload.observe(frame);
    sizing.observe(frame);
    motion.addEventListener("change", changeMotion);
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerout", onWindowExit);
    output.addEventListener("webglcontextlost", onLost);
    addEventListener("blur", onBlur);
    addEventListener("scroll", syncPointer, { passive: true });
    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      viewport.disconnect(); sizing.disconnect(); preload.disconnect();
      motion.removeEventListener("change", changeMotion);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerout", onWindowExit);
      output.removeEventListener("webglcontextlost", onLost);
      removeEventListener("blur", onBlur);
      removeEventListener("scroll", syncPointer);
      engine?.dispose();
    };
  }, []);

  function aimByClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0) {
      select.current(result === 0 ? 1 : 0);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    select.current(nearestPlant(point, rect.width, rect.height, null));
  }

  function aimByKey(event: KeyboardEvent<HTMLButtonElement>) {
    const selection = { ArrowLeft: 0, ArrowRight: 1, Escape: null }[event.key];
    if (selection === undefined) return;
    event.preventDefault();
    select.current(selection);
  }

  const plant = result === null ? null : plants[result];
  const target = result === null ? null : targetPoint(dimensions.width, dimensions.height, result);
  const targetPosition = target ? { left: target.x / dimensions.width * 100 + "%", top: target.y / dimensions.height * 100 + "%" } : undefined;

  return (
    <section ref={section} className="scan-section" data-renderer={ready ? "webgl" : "preview"} data-focused-plant={plant?.id} aria-labelledby="scan-title">
      <div className="scan-visual" aria-hidden="true">
        <div className="scan-preview" hidden={ready}>
          <Image className="scan-ground" src={stageImages.background} alt="" fill unoptimized />
          {plants.map((item, index) => {
            const layout = plantLayout(dimensions.width, dimensions.height, index);
            return <div className="scan-plant" key={item.id} style={{
              left: layout.x * 100 + "%", top: layout.ground * 100 + "%", height: layout.size * 100 + "%",
            }} data-current={index === result}>
              {/* The transparent assets are cropped to their silhouettes and sized by scene height. */}
              <Image alt="" src={index === 0 ? stageImages.lagundi : stageImages.tawa} width={index === 0 ? 604 : 710} height={index === 0 ? 690 : 476} unoptimized />
            </div>;
          })}
          <div className="scan-reticle-fallback" style={targetPosition}><ScanLine size={41} strokeWidth={1.25} /></div>
        </div>
        <canvas ref={canvas} hidden={!ready} />
      </div>
      <div className="scan-caption">
        <h2 id="scan-title">From leaf to match</h2>
        <p id="scan-guide"><span className="scan-mouse">Aim at a leaf.</span><span className="scan-touch">Tap a leaf.</span><span className="sr-only"> This is a scan preview. Use Left and Right to choose a plant or Escape to clear the focus.</span></p>
      </div>
      <button type="button" className="scan-input" aria-label="Preview a leaf scan" aria-describedby="scan-guide"
        onClick={aimByClick} onKeyDown={aimByKey} />
      <div className="scan-result" role="status" aria-atomic="true">
        {plant && <><span>Suggested match</span><strong>{plant.name}</strong><em>{plant.scientific}</em></>}
      </div>
    </section>
  );
}
