import type { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/config/site";
import { isEconomyGuide, restoredEconomyGuides } from "@/src/lib/economy-guides";
import { getPublishedMarketingPosts } from "@/src/lib/marketing-supabase-server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const publicPages = ["/", "/tjanster/redovisning", "/hubben", "/blogg", "/om", "/kontakt", "/integritet"];
  const published = (await getPublishedMarketingPosts()).filter((post) => isEconomyGuide(post.slug));
  const publishedSlugs = new Set(published.map((post) => post.slug));
  const guides = [...published, ...restoredEconomyGuides.filter((post) => !publishedSlugs.has(post.slug))];

  return [
    ...publicPages.map((pathname) => ({ url: `${SITE_CONFIG.url}${pathname}` })),
    ...guides.map((post) => ({
      url: `${SITE_CONFIG.url}/blogg/${post.slug}`,
      lastModified: post.updated_at,
    })),
  ];
}
