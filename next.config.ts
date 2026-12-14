import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_LOCAL_DIST_DIR ?? ".next",
  async redirects() {
    return [
      { source: "/redovisning", destination: "/tjanster/redovisning", permanent: true },
      { source: "/ekonomiguider", destination: "/blogg", permanent: true },
      { source: "/tjanster/rapportering", destination: "/hubben#rapporter", permanent: true },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.pexels.com",
      },
    ],
  },
};

export default nextConfig;
