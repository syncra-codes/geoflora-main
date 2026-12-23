import { ArrowUpRight, Play, Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { destinations } from "./landing-content";

export async function StoreOptions() {
  const platforms = [
    { name: "App Store", system: "For iPhone", url: destinations.ios, Icon: Smartphone },
    { name: "Google Play", system: "For Android", url: destinations.android, Icon: Play },
  ];
  const options = await Promise.all(platforms.map(async (platform) => ({
    ...platform,
    qr: platform.url ? await QRCode.toString(platform.url, { type:"svg",margin:2, color:{dark:"#192820",light:"#fcfaf0"} }) : null,
  })));
  return <div className="store-options">{options.map(({name,system,url,Icon,qr}) => {
    const content = <><Icon className="store-icon" size={29} strokeWidth={1.5} aria-hidden="true" />
      <span className="store-name"><small>{system}</small><strong>{name}</strong></span>
      <span className="store-status">{url ? <ArrowUpRight size={19} aria-hidden="true" /> : "Coming soon"}</span></>;
    return <div key={name} className="store-option">
      {url ? <a className="store-card" href={url} aria-label={`Get GeoFlora on ${name}`}>{content}</a> :
        <div className="store-card store-pending">{content}</div>}
      {qr && <div className="download-qr" aria-hidden="true" dangerouslySetInnerHTML={{__html:qr}} />}
    </div>;
  })}</div>;
}
