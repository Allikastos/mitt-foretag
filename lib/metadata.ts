import type { Metadata } from "next";
import { SITE_CONFIG } from "@/config/site";

type MetadataOptions = {
  pathname?: string;
  type?: "website" | "article";
  // Archived web-studio pages stay reachable and crawlable for old links,
  // but ask search engines not to index them.
  noindex?: boolean;
  // Use the title as written, without the " | Altura Nova" suffix, when it
  // already names the product.
  absoluteTitle?: boolean;
};

export function createMetadata(
  title: string,
  description: string,
  options: MetadataOptions = {}
): Metadata {
  const canonical = options.pathname || undefined;

  return {
    title: options.absoluteTitle ? { absolute: title } : title,
    description,
    alternates: {
      canonical,
    },
    ...(options.noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: options.absoluteTitle ? title : `${title} | ${SITE_CONFIG.name}`,
      description,
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: `${SITE_CONFIG.name} - ${SITE_CONFIG.tagline}`,
        },
      ],
      locale: "sv_SE",
      type: options.type || "website",
      siteName: SITE_CONFIG.name,
      url: canonical,
    },
    twitter: {
      card: "summary_large_image",
      title: options.absoluteTitle ? title : `${title} | ${SITE_CONFIG.name}`,
      description,
      images: ["/twitter-image"],
    },
  };
}
