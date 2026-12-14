const relatedEconomyGuides: Record<string, readonly string[]> = {
  "byta-redovisningsbyra": ["vanliga-bokforingsmisstag", "bankavstamning"],
  "vanliga-bokforingsmisstag": ["bankavstamning", "privatbetalda-foretagsinkop"],
  "privatbetalda-foretagsinkop": ["bankavstamning", "kontantmetoden-och-faktureringsmetoden"],
  "bankavstamning": ["vanliga-bokforingsmisstag", "kontantmetoden-och-faktureringsmetoden"],
  "kontantmetoden-och-faktureringsmetoden": ["bankavstamning", "privatbetalda-foretagsinkop"],
  "stamma-av-kundfordringar-och-leverantorsskulder": ["bankavstamning", "kontantmetoden-och-faktureringsmetoden"],
  "momsunderlag-infor-momsdeklarationen": ["privatbetalda-foretagsinkop", "kontantmetoden-och-faktureringsmetoden"],
  "sena-underlag-och-rattelser": ["momsunderlag-infor-momsdeklarationen", "vanliga-bokforingsmisstag"],
  "bokfora-sjalv-eller-anlita-redovisningskonsult-vad-lonar-sig": ["kontantmetoden-och-faktureringsmetoden", "bankavstamning"],
};

// Website-era posts that are still published in the marketing database. They
// keep answering 200 and stay crawlable, but carry noindex, follow until they
// are removed or redirected. Matched by exact slug only.
const archivedWebsiteArticleSlugs: ReadonlySet<string> = new Set([
  "seo-for-smaforetag",
  "hemsidan-ger-inga-kunder",
  "bygga-hemsida-sjalv-eller-anlita",
  "hemsida-for-hantverkare",
  "bra-startsida-foretag",
  "hemsida-till-fast-pris",
  "hemsida-for-smaforetag",
]);

export function isArchivedWebsiteArticle(slug: string): boolean {
  return archivedWebsiteArticleSlugs.has(slug);
}

export function getArchivedWebsiteArticleSlugs(): readonly string[] {
  return [...archivedWebsiteArticleSlugs];
}

// Membership governs the guide index only. Public availability is decided by
// the marketing post scope, status and publish_at on every request.
export function isEconomyGuide(slug: string): boolean {
  return Object.hasOwn(relatedEconomyGuides, slug);
}

export function getRelatedEconomyGuideSlugs(slug: string): readonly string[] {
  return isEconomyGuide(slug) ? relatedEconomyGuides[slug] : [];
}
