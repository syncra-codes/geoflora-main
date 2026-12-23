"use client";

import { useEffect } from "react";

export function Motion() {
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const hero = document.querySelector<HTMLElement>(".hero");
    const elements = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
    let frame = 0;
    let active = true;
    let height = hero?.offsetHeight ?? 0;

    function update() {
      frame = 0;
      if (!hero || !active) return;
      const distance = Math.max(0, Math.min(scrollY, height));
      hero.style.setProperty("--hero-scroll", distance + "px");
    }
    function queue() {
      if (!frame && active && !preference.matches) frame = requestAnimationFrame(update);
    }
    const reveals = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (!preference.matches) {
          entry.target.animate(
            [{ opacity: .55, transform: "translateY(19px)" }, { opacity: 1, transform: "translateY(0)" }],
            { duration: 660, easing: "cubic-bezier(.2,.7,.2,1)" },
          );
        }
        reveals.unobserve(entry.target);
      }
    }, { threshold: .12 });
    elements.forEach((element) => { if (element.getBoundingClientRect().top > innerHeight) reveals.observe(element); });
    const parallax = new IntersectionObserver(([entry]) => { active = entry.isIntersecting; queue(); });
    function syncPreference() {
      if (preference.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        hero?.style.removeProperty("--hero-scroll");
        for (const element of elements) element.getAnimations().forEach((animation) => animation.cancel());
      } else queue();
    }
    const sizing = new ResizeObserver(([entry]) => { height = entry.contentRect.height; queue(); });
    if (hero) {
      parallax.observe(hero);
      sizing.observe(hero);
    }
    addEventListener("scroll", queue, { passive: true });
    preference.addEventListener("change", syncPreference);
    syncPreference();
    return () => {
      removeEventListener("scroll", queue);
      preference.removeEventListener("change", syncPreference);
      cancelAnimationFrame(frame);
      reveals.disconnect();
      parallax.disconnect();
      sizing.disconnect();
      hero?.style.removeProperty("--hero-scroll");
    };
  }, []);
  return null;
}
