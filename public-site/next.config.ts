import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  turbopack: { root: path.resolve(process.cwd()) },
  poweredByHeader: false,
  devIndicators: false,
};

export default nextConfig;
