import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const footerLinks = [
  ["About GeoFlora", "/about"],
  ["Sources and credits", "/sources"],
  ["Support and feedback", "/support"],
  ["Privacy policy", "/privacy"],
  ["Get the app", "/get-the-app"],
  ["Review process", "/review-process"],
  ["Future", "/future"],
];

export function Footer() {
  return <footer className="footer" data-header-tone="dark">
    <div className="container">
      <div className="footer-grid">
        <div>
          <span className="brand footer-brand" translate="no"><Image src="/images/mark-white.png" width={21} height={31} alt="" />GeoFlora</span>
          <p>A capstone project by Syncra to document and preserve knowledge of Philippine medicinal plants.</p>
        </div>
        <nav aria-label="Footer information">{footerLinks.slice(0,3).map(([name,href]) =>
          <Link key={href} href={href}>{name}<ArrowUpRight size={16} aria-hidden="true" /></Link>)}</nav>
        <nav aria-label="Footer app and policies">{footerLinks.slice(3).map(([name,href]) =>
          <Link key={href} href={href}>{name}<ArrowUpRight size={16} aria-hidden="true" /></Link>)}</nav>
      </div>
      <div className="footer-bottom"><span>Made by <strong translate="no">Syncra</strong></span><span>For education only.</span></div>
    </div>
  </footer>;
}
