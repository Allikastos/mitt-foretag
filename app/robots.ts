import type { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/config/site";
import { buildRobots } from "@/lib/robots-policy";

export default function robots(): MetadataRoute.Robots {
  return buildRobots(process.env.VERCEL_ENV, SITE_CONFIG.url, SITE_CONFIG.domain);
}
