"use client";

import { usePathname } from "next/navigation";
import { SITE_CONFIG } from "@/config/site";

const routeLabels: Record<string, string> = {
  "/exempel": "Exempel",
  "/kontakt": "Kontakt",
  "/om": "Om Altura Nova",
  "/tjanster/redovisning": "Redovisning",
  "/hubben": "Altura Nova Hub",
  "/hubben/exempel": "Så fungerar Hubben",
  "/blogg": "Ekonomiguider",
};

// Pages one level below another listed page get that page as parent.
const routeParents: Record<string, string> = {
  "/hubben/exempel": "/hubben",
};

export function RouteBreadcrumbSchema() {
  const pathname = usePathname();
  const currentLabel = routeLabels[pathname];

  if (!currentLabel) return null;

  const parent = routeParents[pathname];
  const trail = [
    { name: "Hem", item: SITE_CONFIG.url },
    ...(parent ? [{ name: routeLabels[parent], item: `${SITE_CONFIG.url}${parent}` }] : []),
    { name: currentLabel },
  ];

  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((entry, index) => ({ "@type": "ListItem", position: index + 1, ...entry })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
      }}
    />
  );
}
