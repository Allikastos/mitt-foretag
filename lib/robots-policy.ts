import type { MetadataRoute } from "next";

// Only a Vercel Preview build blocks all crawling. Production, local builds
// and any environment without VERCEL_ENV keep the public rules, so a missing
// variable can never hide the production site from search engines.
export function buildRobots(vercelEnv: string | undefined, siteUrl: string, host: string): MetadataRoute.Robots {
  if (vercelEnv === "preview") {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/*", "/api/*", "/hub$", "/hub/"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host,
  };
}
