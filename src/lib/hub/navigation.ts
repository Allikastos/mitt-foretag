export type HubNavItem = {
  href: string;
  label: string;
  compactLabel: string;
};

export type HubNavArea = {
  id: string;
  label: string;
  items: readonly HubNavItem[];
};

export const hubNavAreas: readonly HubNavArea[] = [
  {
    id: "overview",
    label: "Översikt",
    items: [{ href: "/hub", label: "Översikt", compactLabel: "ÖV" }],
  },
  {
    id: "bookkeeping",
    label: "Bokföring",
    items: [{ href: "/hub/bokforing", label: "Bokföring", compactLabel: "BK" }],
  },
  {
    id: "evidence",
    label: "Underlag",
    items: [{ href: "/hub/dokument", label: "Underlag & dokument", compactLabel: "UD" }],
  },
  {
    id: "reports",
    label: "Rapporter",
    items: [{ href: "/hub/rapporter", label: "Rapporter", compactLabel: "RP" }],
  },
  {
    id: "company-settings",
    label: "Företag & inställningar",
    items: [{ href: "/hub/installningar", label: "Företagsinställningar", compactLabel: "FI" }],
  },
  {
    id: "options",
    label: "Tillval",
    items: [
      { href: "/hub/kunder", label: "Kunder & prospektering", compactLabel: "KP" },
      { href: "/hub/fakturor", label: "Fakturering", compactLabel: "FA" },
      { href: "/hub/uppgifter", label: "Uppgifter", compactLabel: "UP" },
      { href: "/hub/processer", label: "Processer", compactLabel: "PR" },
      { href: "/hub/integrationer", label: "Integrationer", compactLabel: "IN" },
    ],
  },
] as const;

export function isHubPathActive(pathname: string, href: string) {
  return pathname === href || (href !== "/hub" && pathname.startsWith(`${href}/`));
}

export function isHubAreaActive(pathname: string, area: HubNavArea) {
  return area.items.some((item) => isHubPathActive(pathname, item.href));
}

export function getHubNavItems() {
  return hubNavAreas.flatMap((area) => area.items);
}
