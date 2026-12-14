import Image from "next/image";
import Link from "next/link";
import { ReceiptFlow } from "@/components/marketing/receipt-flow";
import { ScrollReveal } from "@/components/marketing/scroll-reveal";
import { card, heroEyebrow, heroGrid, heroLead, heroSection, heroTitle, primaryAction, secondaryAction, textLink } from "@/components/marketing/styles";
import { SectionContainer } from "@/components/section-container";
import { SITE_CONFIG } from "@/config/site";
import { createMetadata } from "@/lib/metadata";
import workdayPhoto from "@/public/bilder/arbetsdag.jpg";

const description = "Altura Nova bygger upp hjälp med löpande bokföring och utvecklar bokföringssystemet Altura Nova Hub, där underlag och rapporter hänger ihop.";

export const metadata = createMetadata("Bokföring och redovisning", description, { pathname: "/" });

const paths = [
  { href: "/hubben", label: "Bokföringssystem", title: "Jag vill sköta bokföringen själv", primary: true },
  { href: "/tjanster/redovisning", label: "Redovisning", title: "Jag vill ha hjälp med bokföringen", primary: false },
];

const pathBase = "altura-menu-link flex flex-col rounded-2xl px-5 py-4 transition-colors";
const pathPrimary = `${pathBase} bg-[var(--altura-green)] text-white hover:bg-[var(--altura-green-strong)]`;
const pathSecondary = `${pathBase} border border-[#d3cdbf] bg-white text-[var(--altura-graphite)] hover:border-[var(--altura-green)] hover:bg-[var(--altura-green-light)]`;

const offerings = [
  {
    title: "Redovisning",
    status: "Under uppbyggnad",
    text: "Altura Nova som bokföringspartner: hjälp med löpande bokföring, ordnade underlag, avstämning och uppföljning. Vi tar ännu inte emot redovisningsuppdrag.",
    href: "/tjanster/redovisning",
    linkLabel: "Hjälp med löpande bokföring",
  },
  {
    title: "Altura Nova Hub",
    status: "Förhandsversion",
    text: "Bokföringssystemet där varje verifikation kan följas till sitt originalunderlag, huvudboken och rapporterna. Ännu inte öppet för nya företag.",
    href: "/hubben",
    linkLabel: "Om bokföringssystemet",
  },
  {
    title: "Ekonomiguider",
    status: "Förbereds",
    text: "Praktiska guider om bokföring, underlag och avstämning. De första guiderna förbereds för publicering.",
    href: "/blogg",
    linkLabel: "Till ekonomiguiderna",
  },
];

export default function HomePage() {
  return (
    <ScrollReveal>
      {/* On desktop the first screen fills the window (header excluded, capped), so the next section enters on scroll. */}
      <section className={`${heroSection} lg:flex lg:min-h-[min(calc(100svh-69px),56rem)] lg:items-center`}>
        <SectionContainer>
          <div className={heroGrid}>
            <div>
              <p className={heroEyebrow}>För dig som driver företag</p>
              <h1 className={`${heroTitle} altura-title-lift max-w-[13ch]`}>
                Bokföring och <span className="text-[var(--altura-green)]">redovisning</span>
              </h1>
              <p className={heroLead}>
                Altura Nova utvecklar ett digitalt redovisningsupplägg och bokföringssystemet Altura Nova Hub. Där hänger kvitton och fakturor ihop med verifikationer, huvudbok och rapporter.
              </p>
              <nav aria-label="Välj väg" className="mt-7 grid gap-3 sm:grid-cols-2">
                {paths.map((path) => (
                  <Link key={path.href} href={path.href} className={path.primary ? pathPrimary : pathSecondary}>
                    <span className={`text-xs font-semibold tracking-[0.14em] uppercase ${path.primary ? "text-white/75" : "text-[var(--altura-green)]"}`}>{path.label}</span>
                    <span className="mt-1 flex items-center justify-between gap-3 text-base font-semibold leading-snug">
                      {path.title}
                      <span aria-hidden="true" className="altura-menu-arrow">→</span>
                    </span>
                  </Link>
                ))}
              </nav>
              <p className="mt-5 max-w-[46ch] text-sm leading-6 text-[var(--altura-ink-muted)]">
                Hubben finns i förhandsversion med åtkomst per företag. Frågor? <Link href="/kontakt" className={textLink}>Kontakta oss</Link>
              </p>
            </div>
            <div className="altura-photo-frame">
              <Image
                src={workdayPhoto}
                alt="En hand bläddrar bland papper i en mörkgrön dokumentmapp på ett skrivbord i eftermiddagsljus."
                sizes="(min-width: 1180px) 610px, (min-width: 1024px) 55vw, calc(100vw - 48px)"
                placeholder="blur"
                preload
                className="altura-photo-settle h-auto w-full"
              />
            </div>
          </div>
        </SectionContainer>
      </section>

      <ReceiptFlow />

      <section aria-labelledby="erbjudande" className="py-12 sm:py-16">
        <SectionContainer>
          <div data-reveal>
            <div className="max-w-2xl">
              <h2 id="erbjudande" className="text-3xl font-semibold tracking-tight">Det här finns hos Altura Nova</h2>
              <p className="mt-4 leading-7 text-[var(--altura-ink-muted)]">Altura Nova drivs av Albin Holmberg. Här är läget för varje del just nu.</p>
            </div>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {offerings.map((item) => (
                <li key={item.href} className={`${card} flex flex-col`}>
                  <span className="self-start rounded-full bg-[var(--altura-green-light)] px-3 py-1 text-xs font-semibold text-[var(--altura-green)]">{item.status}</span>
                  <h3 className="mt-4 text-xl font-semibold tracking-tight">{item.title}</h3>
                  <p className="mt-2 flex-1 leading-7 text-[var(--altura-ink-muted)]">{item.text}</p>
                  <Link href={item.href} className={`${textLink} mt-4 self-start`}>{item.linkLabel}</Link>
                </li>
              ))}
            </ul>
          </div>
        </SectionContainer>
      </section>

      <section aria-labelledby="fragor" className="pb-4">
        <SectionContainer>
          <div data-reveal className="flex flex-col gap-6 rounded-3xl bg-[var(--altura-green-light)] p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <h2 id="fragor" className="text-2xl font-semibold tracking-tight">Frågor om bokföring, underlag eller Hubben?</h2>
              <p className="mt-2 leading-7 text-[var(--altura-ink-muted)]">Mejla eller ring Altura Nova. Vänta med att skicka bokföringsunderlag tills vi har kommit överens om hur de ska lämnas.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a href={`mailto:${SITE_CONFIG.contact.email}`} className={primaryAction}>{SITE_CONFIG.contact.email}</a>
              <a href={SITE_CONFIG.contact.phoneHref} className={secondaryAction}>{SITE_CONFIG.contact.phoneDisplay}</a>
            </div>
          </div>
        </SectionContainer>
      </section>
    </ScrollReveal>
  );
}
