import Link from "next/link";
import { StatusBadge } from "@/components/marketing/status-badge";
import { heroEyebrow, heroTitle, primaryAction, secondaryAction, textLink } from "@/components/marketing/styles";
import { SectionContainer } from "@/components/section-container";
import { SITE_CONFIG } from "@/config/site";
import { createMetadata } from "@/lib/metadata";

const description =
  "Altura Nova drivs av Albin Holmberg och bygger bokföringssystemet Altura Nova Hub och ett upplägg för hjälp med löpande bokföring, för dig som driver företag.";

export const metadata = createMetadata("Om Altura Nova", description, { pathname: "/om" });

// From the product principles in docs/product-vision-and-roadmap.md.
const principles = [
  {
    title: "Du ska förstå nästa steg",
    text: "Utan att kunna bokföring ska du förstå vad som behöver göras, och alltid kunna se hur systemet har tolkat det du har lämnat.",
  },
  {
    title: "Förslag, inte dolda beslut",
    text: "Automatik får föreslå, men beslutet syns och fattas av en människa. Ett utkast blir en verifikation först efter granskning.",
  },
  {
    title: "Varje siffra har ett underlag",
    text: "En post i rapporten ska gå att följa till verifikationen och vidare till kvittot eller fakturan.",
  },
  {
    title: "Ingen ser mer än uppdraget kräver",
    text: "Varje företag ser bara sina egna underlag. Avgränsade roller för till exempel bokföringspartner och revisor är planerade.",
  },
];

const parts = [
  {
    status: "preview" as const,
    title: "Altura Nova Hub",
    text: "Bokföringssystemet för dig som vill sköta bokföringen själv. Finns i förhandsversion och är ännu inte öppet för nya företag.",
    href: "/hubben",
    link: "Om bokföringssystemet",
  },
  {
    status: "building" as const,
    title: "Redovisning",
    text: "Hjälp med löpande bokföring för dig som vill att någon annan gör arbetet. Upplägget är under uppbyggnad och vi tar ännu inte emot uppdrag.",
    href: "/tjanster/redovisning",
    link: "Om redovisningen",
  },
];

export default function AboutPage() {
  return (
    <>
      <section className="border-b border-[var(--altura-line)] bg-[var(--altura-paper)] py-12 lg:py-20">
        <SectionContainer>
          <p className={heroEyebrow}>Om oss</p>
          <h1 className={`${heroTitle} max-w-[20ch]`}>Bokföring du kan följa, från underlag till rapport</h1>
          <div className="mt-8 grid gap-6 lg:grid-cols-2 lg:gap-16">
            <p className="text-lg leading-8 text-[var(--altura-graphite)] sm:text-xl sm:leading-9">
              Altura Nova drivs av Albin Holmberg. Företaget bygger bokföringssystemet Altura Nova Hub och ett upplägg för hjälp med löpande bokföring, för dig som driver företag.
            </p>
            <p className="leading-8 text-[var(--altura-ink-muted)]">
              Bakom Altura Nova finns erfarenhet av att bygga system och komplexa digitala lösningar. Den erfarenheten används nu för bokföring och redovisning: ett system där varje siffra går att följa till sitt underlag, och ett upplägg för hjälp med den löpande bokföringen.
            </p>
          </div>
        </SectionContainer>
      </section>

      <SectionContainer className="space-y-20 py-14 sm:py-20">
        <section aria-labelledby="vem" className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <h2 id="vem" className="text-3xl font-semibold tracking-tight">Vem står bakom Altura Nova?</h2>
          <div className="space-y-6">
            <p className="text-lg leading-8 text-[var(--altura-ink-muted)]">
              Albin Holmberg driver Altura Nova och bygger Altura Nova Hub. Både bokföringssystemet och redovisningsupplägget tas fram inom Altura Nova, så att systemet och tjänsten bygger på samma arbetssätt.
            </p>
            <dl className="grid gap-px overflow-hidden rounded-2xl border border-[var(--altura-line)] bg-[var(--altura-line)] sm:grid-cols-3">
              {[
                ["Drivs av", "Albin Holmberg"],
                ["Mejl", SITE_CONFIG.contact.email],
                ["Telefon", SITE_CONFIG.contact.phoneDisplay],
              ].map(([term, value]) => (
                <div key={term} className="bg-white px-4 py-3">
                  <dt className="text-sm text-[var(--altura-ink-muted)]">{term}</dt>
                  <dd className="mt-0.5 font-semibold break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section aria-labelledby="varfor" className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <div>
            <h2 id="varfor" className="text-3xl font-semibold tracking-tight">Varför bygger vi Hubben?</h2>
            <p className="mt-4 text-lg leading-8 text-[var(--altura-ink-muted)]">
              För att du som driver företag ska kunna förstå din bokföring och lita på den. Det här är principerna Hubben byggs efter.
            </p>
          </div>
          <ol className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
            {principles.map((item, index) => (
              <li key={item.title} className="border-t-2 border-[var(--altura-green)] pt-5">
                <p aria-hidden="true" className="font-mono text-sm text-[var(--altura-green)]">0{index + 1}</p>
                <h3 className="mt-2 text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 leading-7 text-[var(--altura-ink-muted)]">{item.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="hur" className="rounded-3xl bg-white p-6 ring-1 ring-[var(--altura-line)] sm:p-10">
          <div className="max-w-3xl">
            <h2 id="hur" className="text-3xl font-semibold tracking-tight">Hur hänger Hubben ihop med redovisningen?</h2>
            <p className="mt-4 text-lg leading-8 text-[var(--altura-ink-muted)]">
              Hubben är bokföringssystemet. Redovisningen är tjänsten där vi gör arbetet åt dig. Båda bygger på samma idé: inget bokförs utan granskning, och varje siffra går att följa till sitt underlag. Välj efter om du vill sköta bokföringen själv eller ha hjälp.
            </p>
          </div>
          <ul className="mt-8 grid gap-4 md:grid-cols-2">
            {parts.map((part) => (
              <li key={part.href} className="flex flex-col rounded-2xl bg-[var(--altura-paper)] p-6">
                <StatusBadge status={part.status} className="self-start" />
                <h3 className="mt-4 text-xl font-semibold tracking-tight">{part.title}</h3>
                <p className="mt-2 flex-1 leading-7 text-[var(--altura-ink-muted)]">{part.text}</p>
                <Link href={part.href} className={`${textLink} mt-4 self-start`}>{part.link}</Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="prata" className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h2 id="prata" className="text-2xl font-semibold tracking-tight">Vill du prata bokföring?</h2>
            <p className="mt-2 leading-7 text-[var(--altura-ink-muted)]">Mejla eller ring. Vi tar ännu inte emot redovisningsuppdrag, och Hubben är inte öppen för nya företag.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={`mailto:${SITE_CONFIG.contact.email}`} className={primaryAction}>Mejla Altura Nova</a>
            <a href={SITE_CONFIG.contact.phoneHref} className={secondaryAction}>Ring {SITE_CONFIG.contact.phoneDisplay}</a>
          </div>
        </section>
      </SectionContainer>
    </>
  );
}
