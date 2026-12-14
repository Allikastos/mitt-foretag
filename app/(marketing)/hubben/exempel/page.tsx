import Link from "next/link";
import { HubDemo } from "@/components/marketing/hub-demo";
import { hubExample as ex, hubExampleSource } from "@/components/marketing/hub-example";
import { JsonLd } from "@/components/marketing/json-ld";
import { StatusBadge } from "@/components/marketing/status-badge";
import { heroEyebrow, heroLead, heroTitle, textLink } from "@/components/marketing/styles";
import { SectionContainer } from "@/components/section-container";
import { SITE_CONFIG } from "@/config/site";
import { createMetadata } from "@/lib/metadata";

const title = "Så fungerar Altura Nova Hub: följ en post från rapport till kvitto";
const description =
  "Ett exempel ur bokföringssystemet Altura Nova Hub: följ kostnaden på konto 5460 från resultatrapporten till verifikation A1 och vidare till kvittot.";

export const metadata = createMetadata(title, description, { pathname: "/hubben/exempel", absoluteTitle: true });

const verified = [
  `Verifikation ${ex.voucher} bokfördes ${ex.dateLabel} efter ett separat godkännande, med 100,00 kr i debet på 5460, 25,00 kr i debet på 2641 och 125,00 kr i kredit på 1930.`,
  `${ex.voucher} gick att öppna från kontot 5460. Resultatrapporten visade 100,00 kr i kostnad.`,
  "Momsunderlaget för dagen visade 25,00 kr i ruta 48 och −25,00 kr i ruta 49.",
  `Kvittot och ${ex.voucher} länkade till varandra i båda riktningarna, och originalfilen gick att öppna.`,
];

const explained = [
  "Vyerna är förenklade återgivningar av Hubbens sidor, inte skärmbilder.",
  "Kvittots utseende, beskrivningstexten och fältet för betalning är illustrationer.",
  "Rutorna markerade Förklaring beskriver sambandet med ord och är inga funktioner i Hubben.",
];

export default function HubExamplePage() {
  return (
    <>
      <section className="bg-[var(--altura-paper)] pt-8 pb-6 lg:pt-10 lg:pb-8">
        <SectionContainer>
          <nav aria-label="Brödsmulor" className="text-sm text-[var(--altura-ink-muted)]">
            <Link href="/hubben" className="underline-offset-4 hover:text-[var(--altura-green)] hover:underline">Altura Nova Hub</Link>
            <span aria-hidden="true" className="mx-2">/</span>
            <span aria-current="page">Exempel</span>
          </nav>
          <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-end lg:gap-14">
            <div>
              <p className={heroEyebrow}>
                Exempel <StatusBadge status="preview" className="tracking-normal normal-case" />
              </p>
              <h1 className={`${heroTitle} max-w-[22ch]`}>Följ en post från rapport till kvitto</h1>
              <p className={heroLead}>
                I Altura Nova Hub hänger rapporten, verifikationen och originalunderlaget ihop. Börja i resultatrapporten, öppna verifikationen bakom kostnaden och gå vidare till kvittot.
              </p>
              <p className="mt-3 max-w-[60ch] text-sm leading-6 text-[var(--altura-ink-muted)]">{hubExampleSource}</p>
            </div>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[var(--altura-line)] bg-[var(--altura-line)] text-sm">
              {[
                ["Händelse", "Inköp, 125,00 kr inklusive moms"],
                ["Datum", ex.dateLabel],
                ["Verifikation", ex.voucher],
                ["Företag", "Syntetiskt testföretag"],
              ].map(([term, value]) => (
                <div key={term} className="bg-white px-4 py-3">
                  <dt className="text-[var(--altura-ink-muted)]">{term}</dt>
                  <dd className="mt-0.5 font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </SectionContainer>
      </section>

      <SectionContainer className="pt-2 pb-10 sm:pb-14">
        <h2 className="sr-only">Demonstration</h2>
        <HubDemo />
      </SectionContainer>

      <SectionContainer className="pb-12 sm:pb-16">
        <section aria-labelledby="underlag-for-exemplet" className="grid gap-6 lg:grid-cols-2">
          <h2 id="underlag-for-exemplet" className="sr-only">Vad exemplet bygger på</h2>
          <div className="rounded-2xl border border-[var(--altura-line)] bg-white p-6">
            <h3 className="text-lg font-semibold">Verifierat i Hubbens testmiljö</h3>
            <ul className="mt-4 space-y-3">
              {verified.map((item) => (
                <li key={item} className="flex gap-3 leading-7 text-[var(--altura-ink-muted)]">
                  <span aria-hidden="true" className="mt-0.5 font-bold text-[var(--altura-green)]">✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-dashed border-[#cfc8b8] bg-[var(--altura-paper)] p-6">
            <h3 className="text-lg font-semibold">Förenklat i exemplet</h3>
            <ul className="mt-4 space-y-3">
              {explained.map((item) => (
                <li key={item} className="flex gap-3 leading-7 text-[var(--altura-ink-muted)]">
                  <span aria-hidden="true" className="mt-0.5 font-bold">–</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="nasta-steg" className="mt-12 flex flex-col gap-6 rounded-3xl bg-[var(--altura-green)] p-6 text-white sm:p-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h2 id="nasta-steg" className="text-2xl font-semibold tracking-tight">Vill du veta mer om Hubben?</h2>
            <p className="mt-2 leading-7 text-white/80">
              Hubben finns i förhandsversion och är ännu inte öppen för nya företag. Det finns inget fastställt pris.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/hubben" className="altura-menu-link inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[var(--altura-green)] hover:bg-[var(--altura-green-light)]">
              Om Altura Nova Hub <span aria-hidden="true" className="altura-menu-arrow">→</span>
            </Link>
            <a href={`mailto:${SITE_CONFIG.contact.email}?subject=${encodeURIComponent("Fråga om Altura Nova Hub")}`} className="altura-menu-link altura-on-dark inline-flex min-h-12 items-center gap-2 rounded-full border border-white/60 px-5 text-sm font-semibold text-white hover:bg-white/10">
              Mejla om Hubben
            </a>
          </div>
        </section>
        <p className="mt-6 text-sm leading-6 text-[var(--altura-ink-muted)]">
          Vill du hellre ha hjälp med bokföringen? Läs om <Link href="/tjanster/redovisning" className={textLink}>Altura Nova som bokföringspartner</Link>.
        </p>
      </SectionContainer>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          "@id": `${SITE_CONFIG.url}/hubben/exempel#webpage`,
          name: title,
          description,
          inLanguage: "sv-SE",
          url: `${SITE_CONFIG.url}/hubben/exempel`,
          about: { "@id": `${SITE_CONFIG.url}/hubben#software` },
          isPartOf: { "@id": `${SITE_CONFIG.url}/#website` },
        }}
      />
    </>
  );
}
