import type { ReactNode } from "react";
import { Footer } from "../footer";
import "./explore.css";

export default function ExploreLayout({ children }: { children: ReactNode }) {
  return <>{children}<Footer /></>;
}
