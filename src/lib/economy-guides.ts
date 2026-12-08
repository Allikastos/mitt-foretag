import { LOCAL_SEO_POSTS } from "./local-posts";

const restoredGuideSlugs = new Set(["byta-redovisningsbyra", "vanliga-bokforingsmisstag"]);

export const restoredEconomyGuides = LOCAL_SEO_POSTS.filter((post) => restoredGuideSlugs.has(post.slug));

// The editor still uses /blogg/[slug]. Only these editorially selected topics
// appear in the economy index, and only after passing the public status check.
export const plannedEconomyGuideSlugs = [
  "privatbetalda-foretagsinkop",
  "bankavstamning",
  "kontantmetoden-och-faktureringsmetoden",
  "stamma-av-kundfordringar-och-leverantorsskulder",
  "momsunderlag-infor-momsdeklarationen",
  "sena-underlag-och-rattelser",
] as const;

export function isEconomyGuide(slug: string): boolean {
  return restoredGuideSlugs.has(slug) || plannedEconomyGuideSlugs.some((candidate) => candidate === slug);
}

export function getRestoredEconomyGuide(slug: string) {
  return restoredEconomyGuides.find((post) => post.slug === slug) ?? null;
}
