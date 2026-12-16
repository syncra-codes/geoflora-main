"use client";

import Lenis from "lenis";
import { useEffect } from "react";

const easeOut = (time: number) => 1 - (1 - time) ** 4;

function focusSection(target: HTMLElement) {
  if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

export function LandingScroll() {
  useEffect(() => {
    const scroll = new Lenis({ autoRaf: true, lerp: .095, smoothWheel: true, syncTouch: false });
    const entryHash = location.hash;
    const entryFrame = requestAnimationFrame(() => {
      // Wait for the woodland chapter to set its layout before aligning an incoming deep link.
      const target = document.getElementById(entryHash.slice(1));
      if (!target || location.hash !== entryHash) return;
      scroll.resize();
      scroll.scrollTo(target, { immediate: true, onComplete: () => focusSection(target) });
    });

    function followSection(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href^='#']") : null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const hash = link.hash;
      const target = hash ? document.getElementById(hash.slice(1)) : null;
      if (!target) return;

      event.preventDefault();
      if (location.hash !== hash) history.pushState(history.state, "", hash);
      const immediate = link.classList.contains("skip-link");
      cancelAnimationFrame(entryFrame);
      scroll.resize();
      scroll.scrollTo(target, {
        immediate,
        duration: .9,
        easing: easeOut,
        onComplete: () => {
          // Map loading and inline disclosures can move the section during the scroll.
          scroll.resize();
          scroll.scrollTo(target, { immediate, duration: .16, easing: easeOut, onComplete: () => focusSection(target) });
        },
      });
    }

    document.addEventListener("click", followSection);
    return () => {
      document.removeEventListener("click", followSection);
      cancelAnimationFrame(entryFrame);
      scroll.destroy();
    };
  }, []);

  return null;
}
