import Link from "next/link";
import { FaqSection } from "@/components/marketing/faq-section";
import { JsonLd } from "@/components/marketing/json-ld";
import { StatusBadge, type Status } from "@/components/marketing/status-badge";
import { card, heroEyebrow, heroGrid, heroLead, heroSection, heroTitle, primaryAction, secondaryAction, textLink } from "@/components/marketing/styles";
import { ReportSample } from "@/components/marketing/report-sample";
import { SectionContainer } from "@/components/section-container";
import { SITE_CONFIG } from "@/config/site";
import { createMetadata } from "@/lib/metadata";

const title = "Bokföringssystem för dig som driver företag | Altura Nova Hub";
const description = "Altura Nova Hub är ett bokföringssystem där kvitton, verifikationer, huvudbok och momsunderlag hänger ihop. Se ett exempel. Finns i förhandsversion.";

export const metadata = createMetadata(title, description, { pathname: "/hubben", absoluteTitle: true });

const mailHub = `mailto:${SITE_CONFIG.contact.email}?subject=${encodeURIComponent("Fråga om Altura Nova Hub")}`;

const fitsYou = [
  "sparar kvitton och fakturor digitalt och vill ha dem kopplade till bokföringen",
  "vill se och godkänna konteringen innan något bokförs",
  "vill kunna följa en siffra i momsunderlaget eller huvudboken tillbaka till kvittot",
];

// Only what is verified for the preview version described on this page.
const previewScope = [
  "Bokföring för enskild firma med kontantmetoden, i svenska kronor.",
  "Kontering för hand i Ny verifikation, med granskning innan utkastet bokförs.",
  "Du bokför betalningar själv som verifikationer utifrån kontoutdraget. Avstämning mot kontoutdrag provas än så länge bara lokalt.",
  "Rapporterna läses i Hubben. Det finns ingen export i SIE- eller CSV-format.",
  "Bokslut ingår inte ännu.",
  "Bokföringen provas med syntetiska testföretag. Hubben är inte öppen för nya företag.",
];

const features: { status: Status; title: string; text: string }[] = [
  { status: "preview", title: "Underlag", text: "Ladda upp kvitton och fakturor som original. Originalet kopplas till verifikationen, och varje företag ser bara sina egna underlag." },
  { status: "preview", title: "Ny verifikation", text: "Välj konton och belopp i debet och kredit. Summeringen visar vad som saknas tills raderna balanserar." },
  { status: "preview", title: "Granskning före bokföring", text: "Ett utkast granskas innan det bokförs. Den bokförda verifikationen får ett nummer och kan inte ändras i efterhand." },
  { status: "preview", title: "Rapporter", text: "Huvudbok, resultat- och balansrapport och momsunderlag per ruta. Visa rader leder från en momsruta till verifikationerna bakom." },
  { status: "preview", title: "Återstår för perioden", text: "En kontrollista för vald period visar öppna utkast och avvikelser i momsunderlaget." },
  { status: "preview", title: "Rättelse genom återföring", text: "En felaktig verifikation rättas med en ny som återför den. Hel återföring finns i dag för verifikationer utan moms." },
  { status: "test", title: "Bankavstämning", text: "Stäm av företagskontot 1930 mot kontoutdraget och förbered en kontering direkt från en bankrad." },
  { status: "test", title: "Periodlåsning", text: "Lås en avslutad period så att inget mer kan bokföras där." },
  { status: "test", title: "Fakturor för aktiebolag", text: "Kund- och leverantörsfakturor med hel betalning, för aktiebolag som använder faktureringsmetoden." },
  { status: "planned", title: "Bokslut", text: "Bokslutsposter, årets resultat och ingående balanser för nästa räkenskapsår." },
  { status: "planned", title: "Roller för partner och revisor", text: "Avgränsad åtkomst för redovisningskonsult, revisor och den som bara lämnar underlag." },
  { status: "planned", title: "Fler företagsformer", text: "Förhandsversionen är byggd kring enskild firma med kontantmetoden. Stöd för fler företagsformer är planerat." },
];

const featureGroups: { status: Status; note: string }[] = [
  { status: "preview", note: "Provat med syntetiska data i förhandsversionen." },
  { status: "test", note: "Finns i koden och provas lokalt, men inte i förhandsversionen." },
  { status: "planned", note: "Finns inte ännu." },
];

const facts = [
  { term: "Företagsform", value: "Enskild firma", note: "Flöden för aktiebolag provas i testmiljö." },
  { term: "Bokföringsmetod", value: "Kontantmetoden", note: "Bokföring i svenska kronor." },
  { term: "Tillgång", value: "Inte öppen för nya företag", note: "Åtkomst aktiveras per företag efter ett separat godkännande." },
  { term: "Pris", value: "Inget fastställt pris", note: "Hubben tar inte betalt i dag." },
];

// What the owner does and what the preview version does. Only verified behaviour.
const division = [
  { step: "Underlag", you: "Laddar upp kvittot eller fakturan som original.", hub: "Sparar originalet och kopplar det till verifikationen. Varje företag ser bara sina egna underlag." },
  { step: "Kontering", you: "Väljer konton och belopp i debet och kredit.", hub: "Visar vad som saknas tills debet och kredit är lika." },
  { step: "Bokföring", you: "Granskar och godkänner utkastet.", hub: "Ger verifikationen ett nummer och gör raderna skrivskyddade." },
  { step: "Betalningar", you: "Bokför betalningar som verifikationer utifrån kontoutdraget.", hub: "Tar med dem i huvudbok och rapporter. Avstämning mot kontoutdrag provas än så länge bara lokalt." },
  { step: "Rapporter", you: "Väljer period och läser rapporterna.", hub: "Räknar fram huvudbok, resultat, balans och momsunderlag per ruta från bokförda verifikationer." },
  { step: "Rättelser", you: "Skapar en återföring och anger orsaken.", hub: "Bokför återföringen som en ny verifikation efter granskning. Hel återföring finns för verifikationer utan moms." },
  { step: "Moms och bokslut", you: "Lämnar momsdeklarationen själv. Bokslut görs utanför Hubben.", hub: "Visar momsunderlaget per ruta. Bokslut ingår inte ännu." },
];

const faqs = [
  {
    question: "Vad är Altura Nova Hub?",
    answer: "Ett bokföringssystem i webbläsaren som Altura Nova utvecklar. Underlag, verifikationer och rapporter hänger ihop, så att varje siffra går att följa tillbaka till sitt original.",
  },
  {
    question: "Kan jag börja använda Hubben nu?",
    answer: "Inte ännu. Hubben är inte öppen för nya företag. Bokföringen provas med syntetiska testföretag, och åtkomst aktiveras per företag efter ett separat godkännande.",
  },
  {
    question: "Vad kostar Hubben?",
    answer: "Det finns inget fastställt pris för Hubben ännu.",
  },
  {
    question: "Bokför Hubben automatiskt?",
    answer: "Nej. Du väljer konton och belopp, och ett utkast blir en verifikation först när det har granskats och godkänts.",
  },
  {
    question: "Vilka företag är Hubben byggd för?",
    answer: "Förhandsversionen är först byggd för enskild firma med kontantmetoden och svenska kronor. Flöden för aktiebolag med faktureringsmetoden provas i testmiljö. Stöd för fler företagsformer är planerat.",
  },
  {
    question: "Kan min redovisningskonsult arbeta i Hubben?",
    answer: "Avgränsade roller för redovisningskonsult, revisor och den som bara lämnar underlag är planerade men finns inte ännu.",
  },
];

export default function HubPage() {
  return (
    <>
      <section className={heroSection}>
        <SectionContainer>
          <div className={heroGrid}>
            <div>
              <p className={heroEyebrow}>
                Altura Nova Hub <StatusBadge status="preview" className="tracking-normal normal-case" />
              </p>
              <h1 className={`${heroTitle} max-w-[16ch]`}>
                Bokföringssystem för dig som <span className="text-[var(--altura-green)]">driver företag</span>
              </h1>
              <p className={heroLead}>
                Altura Nova Hub är ett bokföringssystem där kvittot, verifikationen och rapporterna hänger ihop. Du granskar konteringen innan den bokförs och kan följa en siffra i momsunderlaget tillbaka till underlaget.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link href="/hubben/exempel" className={primaryAction}>
                  Se hur Hubben fungerar <span aria-hidden="true" className="altura-menu-arrow">→</span>
                </Link>
                <a href={mailHub} className={secondaryAction}>Mejla om Hubben</a>
              </div>
              <p className="mt-5 max-w-[46ch] text-sm leading-6 text-[var(--altura-ink-muted)]">
                Hubben är ännu inte öppen för nya företag. <Link href="#tillgang" className={textLink}>Vem har tillgång i dag?</Link>
              </p>
            </div>
            <ReportSample />
          </div>
        </SectionContainer>
      </section>

      <SectionContainer className="pt-8 sm:pt-10">
        <section aria-labelledby="fakta" className="rounded-2xl border border-[var(--altura-line)] bg-white">
          <h2 id="fakta" className="sr-only">Fakta om förhandsversionen</h2>
          <dl className="grid divide-y divide-[var(--altura-line)] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            {facts.map((fact, index) => (
              <div key={fact.term} className={`px-5 py-4 sm:py-5 ${index % 2 === 1 ? "sm:border-l sm:border-[var(--altura-line)] lg:border-l-0" : ""} ${index > 1 ? "sm:border-t sm:border-[var(--altura-line)] lg:border-t-0" : ""}`}>
                <dt className="text-xs font-semibold tracking-[0.14em] text-[var(--altura-green)] uppercase">{fact.term}</dt>
                <dd className="mt-1.5 font-semibold">{fact.value}</dd>
                <dd className="mt-1 text-sm leading-6 text-[var(--altura-ink-muted)]">{fact.note}</dd>
              </div>
            ))}
          </dl>
        </section>
      </SectionContainer>

      <SectionContainer className="space-y-16 py-12 sm:py-16">
        <section aria-labelledby="passar">
          <div className="max-w-3xl">
            <h2 id="passar" className="text-3xl font-semibold tracking-tight">Vilket bokföringssystem passar ditt företag?</h2>
            <p className="mt-4 text-lg leading-8 text-[var(--altura-ink-muted)]">
              Ett bokföringssystem passar när det klarar din företagsform och redovisningsmetod, gör det enkelt att spara underlagen och låter dig kontrollera varje siffra. Välj också efter hur du arbetar: själv, med någon i företaget eller med en bokföringspartner.
            </p>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2 md:items-start">
            <div className={card}>
              <h3 className="text-xl font-semibold tracking-tight">Hubben är byggd för dig som</h3>
              <ul className="mt-4 space-y-3">
                {fitsYou.map((item) => (
                  <li key={item} className="flex gap-3 leading-7 text-[var(--altura-ink-muted)]">
                    <span aria-hidden="true" className="mt-0.5 font-bold text-[var(--altura-green)]">✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-[#e3dfd5] bg-[var(--altura-paper)] p-6">
              <h3 className="text-xl font-semibold tracking-tight">Det här ingår i förhandsversionen</h3>
              <ul className="mt-4 space-y-3">
                {previewScope.map((item) => (
                  <li key={item} className="flex gap-3 leading-7 text-[var(--altura-ink-muted)]">
                    <span aria-hidden="true" className="mt-0.5 font-bold">–</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="rapporter" aria-labelledby="rapporter-rubrik" className="scroll-mt-24 grid gap-8 rounded-3xl bg-[var(--altura-green)] p-6 text-white sm:p-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="max-w-2xl">
            <h2 id="rapporter-rubrik" className="text-3xl font-semibold tracking-tight">Kan jag följa en siffra tillbaka till kvittot?</h2>
            <p className="mt-4 text-lg leading-8 text-white/80">
              Ja. Från resultatrapporten öppnar du kontot, från kontot verifikationen och från verifikationen originalunderlaget. I exemplet följer du ett inköp på 125 kronor, med 25 kronor i ingående moms, hela vägen.
            </p>
          </div>
          <Link href="/hubben/exempel" className="altura-menu-link altura-on-dark inline-flex min-h-12 items-center gap-2 self-start rounded-full bg-white px-5 text-sm font-semibold text-[var(--altura-green)] hover:bg-[var(--altura-green-light)] lg:self-center">
            Se hur Hubben fungerar <span aria-hidden="true" className="altura-menu-arrow">→</span>
          </Link>
        </section>

        <section id="ansvar" aria-labelledby="ansvar-rubrik" className="scroll-mt-24">
          <div className="max-w-3xl">
            <h2 id="ansvar-rubrik" className="text-3xl font-semibold tracking-tight">Vad gör jag själv och vad gör Hubben?</h2>
            <p className="mt-4 text-lg leading-8 text-[var(--altura-ink-muted)]">
              Du fattar besluten om bokföringen. Hubben sparar underlagen, kontrollerar att raderna balanserar, skyddar det bokförda och räknar fram rapporterna. Tabellen gäller förhandsversionen.
            </p>
          </div>
          <div className="mt-8 overflow-x-auto rounded-2xl border border-[var(--altura-line)] bg-white">
            <table className="w-full min-w-[40rem] text-left">
              <caption className="sr-only">Fördelning av arbetet mellan dig och Altura Nova Hub i förhandsversionen</caption>
              <thead className="bg-[var(--altura-paper)] text-sm">
                <tr>
                  <th scope="col" className="w-[18%] px-5 py-3.5 font-semibold">Moment</th>
                  <th scope="col" className="w-[41%] px-5 py-3.5 font-semibold">Du gör</th>
                  <th scope="col" className="w-[41%] px-5 py-3.5 font-semibold text-[var(--altura-green)]">Hubben gör</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--altura-line)] align-top leading-7">
                {division.map((row) => (
                  <tr key={row.step}>
                    <th scope="row" className="px-5 py-4 font-semibold">{row.step}</th>
                    <td className="px-5 py-4 text-[var(--altura-ink-muted)]">{row.you}</td>
                    <td className="px-5 py-4 text-[var(--altura-ink-muted)]">{row.hub}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="funktioner" aria-labelledby="funktioner-rubrik" className="scroll-mt-24">
          <div className="max-w-3xl">
            <h2 id="funktioner-rubrik" className="text-3xl font-semibold tracking-tight">Vad kan jag göra i Altura Nova Hub?</h2>
            <p className="mt-4 text-lg leading-8 text-[var(--altura-ink-muted)]">
              I förhandsversionen kan du spara underlag, kontera och granska verifikationer och följa dem i huvudbok, resultat, balans och momsunderlag. Vissa delar provas än så länge bara i testmiljö, och några är planerade.
            </p>
          </div>
          <div className="mt-8 space-y-4">
            {featureGroups.map((group) => (
              <section key={group.status} aria-labelledby={`funktioner-${group.status}`} className={`rounded-2xl border p-5 sm:p-6 ${group.status === "planned" ? "border-dashed border-[#c9cbd8] bg-[var(--altura-paper)]" : "border-[#e3dfd5] bg-white"}`}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h3 id={`funktioner-${group.status}`}><StatusBadge status={group.status} /></h3>
                  <p className="text-sm text-[var(--altura-ink-muted)]">{group.note}</p>
                </div>
                <ul className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                  {features.filter((feature) => feature.status === group.status).map((feature) => (
                    <li key={feature.title} className="border-t border-[#e3dfd5] pt-4">
                      <h4 className="font-semibold">{feature.title}</h4>
                      <p className="mt-1 leading-7 text-[var(--altura-ink-muted)]">{feature.text}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>

        <section id="tillgang" aria-labelledby="tillgang-rubrik" className="scroll-mt-24">
          <h2 id="tillgang-rubrik" className="text-3xl font-semibold tracking-tight">Vem kan använda Hubben i dag?</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className={card}>
              <h3 className="text-xl font-semibold tracking-tight">Tillgång</h3>
              <p className="mt-3 leading-7 text-[var(--altura-ink-muted)]">
                Hubben är ännu inte öppen för nya företag. Bokföringen provas med syntetiska testföretag i separata testmiljöer, och åtkomst aktiveras per företag efter ett separat godkännande. Det finns inget pris ännu.
              </p>
              <p className="mt-4 leading-7">
                Har ditt företag redan åtkomst kan du <Link href="/hub" className={textLink}>logga in i Hubben</Link>.
              </p>
            </div>
            <div className="flex flex-col rounded-2xl bg-[var(--altura-green-light)] p-6">
              <h3 className="text-xl font-semibold tracking-tight">Frågor om Hubben</h3>
              <p className="mt-3 flex-1 leading-7 text-[var(--altura-ink-muted)]">
                Vill du veta mer, eller berätta hur du sköter bokföringen i dag, kan du mejla eller ringa Altura Nova.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a href={mailHub} className={primaryAction}>Mejla om Hubben</a>
                <a href={SITE_CONFIG.contact.phoneHref} className={secondaryAction}>Ring {SITE_CONFIG.contact.phoneDisplay}</a>
              </div>
            </div>
          </div>
        </section>

        <FaqSection id="vanliga-fragor" title="Vanliga frågor om Altura Nova Hub" items={faqs} />

        <section aria-labelledby="partner" className="flex flex-col gap-5 rounded-3xl border border-[#e3dfd5] bg-white p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h2 id="partner" className="text-2xl font-semibold tracking-tight">Vill du hellre att någon annan sköter bokföringen?</h2>
            <p className="mt-2 leading-7 text-[var(--altura-ink-muted)]">Altura Nova bygger också upp ett upplägg för hjälp med löpande bokföring. Upplägget är under uppbyggnad.</p>
          </div>
          <Link href="/tjanster/redovisning" className={`${secondaryAction} self-start md:self-auto`}>
            Altura Nova som bokföringspartner <span aria-hidden="true" className="altura-menu-arrow">→</span>
          </Link>
        </section>
      </SectionContainer>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          "@id": `${SITE_CONFIG.url}/hubben#software`,
          name: "Altura Nova Hub",
          applicationCategory: "BusinessApplication",
          operatingSystem: "Webbläsare",
          inLanguage: "sv-SE",
          url: `${SITE_CONFIG.url}/hubben`,
          description: "Bokföringssystem där kvitton, verifikationer, huvudbok och momsunderlag hänger ihop. Finns i förhandsversion och är ännu inte öppet för nya företag.",
          publisher: { "@id": `${SITE_CONFIG.url}/#organization` },
        }}
      />
    </>
  );
}
