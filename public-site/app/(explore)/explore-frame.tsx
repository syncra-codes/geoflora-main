import type { ReactNode } from "react";
export function ExploreFrame({ children }: { children: ReactNode }) {
  return <main id="main" className="container explore-main public-reading-page" tabIndex={-1}>{children}</main>;
}

export function ExploreHeading({ title, children }: { title: string; children: ReactNode }) {
  return <div className="explore-heading"><h1>{title}</h1><p>{children}</p></div>;
}
