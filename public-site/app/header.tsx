"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { useEffect, useRef, useState, type AnchorHTMLAttributes } from "react";
import { HeaderGlass } from "./header-glass";

const sections = [
  ["How it works", "how-it-works"],
  ["Features", "features"],
  ["FAQ", "faq"],
  ["Map", "/map"],
  ["Catalog", "/plants"],
] as const;

function HeaderLink({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return href.startsWith("/") ? <Link href={href} scroll={!href.startsWith("/#")} {...props} /> : <a href={href} {...props} />;
}

export function Header() {
  const path = usePathname();
  return <RouteHeader key={path} landing={path === "/"} />;
}

function RouteHeader({ landing }: { landing: boolean }) {
  const homeSection = (section: string) => landing ? `#${section}` : `/#${section}`;
  // A section is on the home page; the catalog and the map have pages of their own.
  const sectionHref = (section: string) => section.startsWith("/") ? section : homeSection(section);
  const [glass, setGlass] = useState({ compact: !landing, dark: landing });
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    const regions = [...document.querySelectorAll<HTMLElement>("[data-header-tone]")];
    let pending = 0;
    const measure = () => {
      pending = 0;
      const sampleY = (header.current?.getBoundingClientRect().bottom ?? 64) - 20;
      const region = regions.findLast((element) => {
        if (element.dataset.headerInactive) return false;
        const rect = element.getBoundingClientRect();
        return rect.top <= sampleY && rect.bottom > sampleY;
      });
      const next = { compact: !landing || scrollY > 52, dark: region ? region.dataset.headerTone === "dark" : landing };
      setGlass((current) => current.compact === next.compact && current.dark === next.dark ? current : next);
    };
    const queue = () => { if (!pending) pending = requestAnimationFrame(measure); };
    const desktop = matchMedia("(min-width: 1001px)");
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false); };
    measure();
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      removeEventListener("scroll", queue);
      removeEventListener("resize", queue);
      desktop.removeEventListener("change", closeOnDesktop);
      cancelAnimationFrame(pending);
    };
  }, [landing]);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    };
    addEventListener("keydown", close);
    addEventListener("pointerdown", closeOutside);
    return () => {
      removeEventListener("keydown", close);
      removeEventListener("pointerdown", closeOutside);
    };
  }, [open]);

  return (
    <header ref={header} className="site-header" data-compact={glass.compact} data-tone={glass.compact && !glass.dark ? "light" : "dark"}>
      <nav className="nav-bar" aria-label="Main navigation">
        <HeaderGlass compact={glass.compact} />
        <div className="desktop-nav">{sections.map(([label, section]) =>
          <HeaderLink key={section} href={sectionHref(section)}>{label}</HeaderLink>)}</div>
        <button ref={menuButton} type="button" className="menu-toggle" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((value) => !value)}>
          {open ? <X size={17} aria-hidden="true" /> : <Menu size={17} aria-hidden="true" />}<span>{open ? "Close" : "Menu"}</span>
        </button>
        <HeaderLink href={landing ? "#top" : "/"} className="brand" onClick={() => setOpen(false)}
          aria-label={landing ? "GeoFlora, return to top" : "GeoFlora, home"}>
          <Image className="brand-white" src="/images/mark-white.png" width={20} height={29} alt="" />
          <Image className="brand-black" src="/images/mark-black.png" width={20} height={29} alt="" />
          <span translate="no">GeoFlora</span>
        </HeaderLink>
        <HeaderLink className="nav-download" href={homeSection("download")} onClick={() => setOpen(false)}>Get the app <ArrowUpRight size={15} aria-hidden="true" /></HeaderLink>
      </nav>
      <div className="mobile-nav" data-open={open} inert={!open} id="mobile-nav">
        {sections.map(([label, section]) =>
          <HeaderLink key={section} href={sectionHref(section)} onClick={() => setOpen(false)}>{label}<ArrowUpRight size={16} aria-hidden="true" /></HeaderLink>)}
      </div>
    </header>
  );
}
