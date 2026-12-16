"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function WoodlandChapter({ intro, children }: { intro: ReactNode; children: ReactNode }) {
  const chapter = useRef<HTMLDivElement>(null);
  const window = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = chapter.current;
    const screen = window.current;
    if (!root || !screen) return;
    const seed = root.querySelector<HTMLElement>(".woodland-pill");
    const statement = root.querySelector<HTMLElement>(".woodland-intro");
    if (!seed || !statement) return;

    const motion = matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 560px)");
    let pending = 0;
    let mounted = true;
    let inView = false;

    function measure() {
      pending = 0;
      if (!root || !screen || !seed || !statement) return;
      const enabled = motion.matches;
      if (root.dataset.enhanced !== String(enabled)) root.dataset.enhanced = String(enabled);
      if (!enabled) {
        screen.inert = false;
        statement.inert = false;
        delete screen.dataset.headerInactive;
        screen.style.removeProperty("clip-path");
        root.style.removeProperty("--scan-copy");
        root.style.removeProperty("--woodland-intro");
        return;
      }

      const scene = screen.getBoundingClientRect();
      const pill = seed.getBoundingClientRect();
      const chapterBounds = root.getBoundingClientRect();
      const span = Math.max(1, chapterBounds.height - scene.height);
      const phase = Math.max(0, Math.min(1, (-chapterBounds.top / span - .14) / .7));
      const eased = phase * phase * (3 - 2 * phase);
      const remaining = 1 - eased;
      const radius = pill.height / 2 * remaining;

      screen.style.clipPath = "inset(" + [
        Math.max(0, pill.top - scene.top) * remaining,
        Math.max(0, scene.right - pill.right) * remaining,
        Math.max(0, scene.bottom - pill.bottom) * remaining,
        Math.max(0, pill.left - scene.left) * remaining,
      ].map((edge) => edge + "px").join(" ") + " round " + radius + "px)";
      root.style.setProperty("--scan-copy", String(Math.max(0, (eased - .82) / .18)));
      root.style.setProperty("--woodland-intro", String(1 - Math.max(0, (eased - .22) / .78)));
      screen.inert = phase < .99;
      statement.inert = phase >= .99;
      if (eased >= .82) delete screen.dataset.headerInactive;
      else screen.dataset.headerInactive = "true";
    }

    const queue = () => { if (!pending && inView) pending = requestAnimationFrame(measure); };
    const visibility = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; queue(); }, { rootMargin: "200px" });
    const update = () => { if (!pending) pending = requestAnimationFrame(measure); };
    const size = new ResizeObserver(update);
    const followAnchor = () => {
      const target = location.hash === "#how-it-works" ? root : location.hash === "#scan-demo" ? root.querySelector("#scan-demo") : null;
      if (!target) return;
      target.scrollIntoView({ block: "start", behavior: "instant" });
      update();
    };
    const change = () => {
      measure();
      followAnchor();
    };
    visibility.observe(root);
    size.observe(seed);
    measure();
    followAnchor();
    void document.fonts.ready.then(() => { if (mounted) update(); });
    motion.addEventListener("change", change);
    addEventListener("hashchange", update);
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", update);
    return () => {
      mounted = false;
      visibility.disconnect();
      size.disconnect();
      motion.removeEventListener("change", change);
      removeEventListener("hashchange", update);
      removeEventListener("scroll", queue);
      removeEventListener("resize", update);
      cancelAnimationFrame(pending);
    };
  }, []);

  return (
    <div ref={chapter} className="woodland-chapter" id="how-it-works" data-header-tone="light">
      <div className="woodland-anchor" id="scan-demo" tabIndex={-1} />
      <div className="woodland-pin">
        <div className="woodland-intro">{intro}</div>
        <div ref={window} className="woodland-window" data-header-tone="dark">{children}</div>
      </div>
    </div>
  );
}
