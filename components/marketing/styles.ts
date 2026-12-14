// Shared link styles for the economy-focused public pages, so the same
// action looks the same on the start page, Redovisning, Hubben and Kontakt.
export const primaryAction =
  "altura-menu-link inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--altura-green)] px-5 text-sm font-semibold text-white hover:bg-[var(--altura-green-strong)]";

export const secondaryAction =
  "altura-menu-link inline-flex min-h-12 items-center gap-2 rounded-full border border-[#d3cdbf] bg-white px-5 text-sm font-semibold text-[var(--altura-green)] hover:bg-[var(--altura-green-light)]";

export const textLink =
  "font-semibold text-[var(--altura-green)] underline underline-offset-4 hover:decoration-2";

export const card = "rounded-2xl border border-[#e3dfd5] bg-white p-6";

// One hero for the start page, Hubben and Redovisning, so the three pages
// share container, headline scale and rhythm.
export const heroSection = "border-b border-[#e3dfd5] bg-[var(--altura-paper)] py-10 lg:py-16";

export const heroGrid = "grid items-center gap-8 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-10";

export const heroEyebrow =
  "flex flex-wrap items-center gap-3 text-sm font-semibold tracking-[0.16em] text-[var(--altura-green)] uppercase";

export const heroTitle =
  "mt-4 text-[clamp(2.4rem,4.2vw,3.6rem)] font-semibold leading-[1.03] tracking-[-0.055em] text-balance";

export const heroLead = "mt-5 max-w-[46ch] text-base leading-relaxed text-[var(--altura-ink-muted)] sm:text-lg";
