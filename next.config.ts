import type { NextConfig } from "next";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  // Local isolated copies may live below /private/tmp. Keep Turbopack's
  // resolver anchored at this project rather than the temporary parent folder.
  turbopack: {
    root: projectRoot,
  },
  distDir: process.env.NEXT_LOCAL_DIST_DIR ?? ".next",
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
