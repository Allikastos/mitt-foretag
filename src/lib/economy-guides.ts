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

// Membership governs the guide index only. Public availability is decided by
// the marketing post scope, status and publish_at on every request.
export function isEconomyGuide(slug: string): boolean {
  return Object.hasOwn(relatedEconomyGuides, slug);
}

export function getRelatedEconomyGuideSlugs(slug: string): readonly string[] {
  return isEconomyGuide(slug) ? relatedEconomyGuides[slug] : [];
}
