import type { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/config/site";
import { isEconomyGuide } from "@/src/lib/economy-guides";
import { getPublishedMarketingPosts } from "@/src/lib/marketing-supabase-server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const publicPages = ["/", "/tjanster/redovisning", "/hubben", "/hubben/exempel", "/blogg", "/om", "/kontakt", "/integritet"];
  const guides = (await getPublishedMarketingPosts()).filter((post) => isEconomyGuide(post.slug));

  return [
    ...publicPages.map((pathname) => ({ url: `${SITE_CONFIG.url}${pathname}` })),
    ...guides.map((post) => ({
      url: `${SITE_CONFIG.url}/blogg/${post.slug}`,
      lastModified: post.updated_at,
    })),
  ];
}
