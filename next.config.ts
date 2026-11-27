import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep builds green while the scaffold is being wired up; lint is run via `npm run lint`.
  eslint: { ignoreDuringBuilds: true },
  // Leaflet ships CSS + images; nothing special needed.
  transpilePackages: [],
};

export default nextConfig;
