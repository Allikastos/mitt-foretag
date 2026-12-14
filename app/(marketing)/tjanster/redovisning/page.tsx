import Link from "next/link";
import { FaqSection } from "@/components/marketing/faq-section";
import { StatusBadge } from "@/components/marketing/status-badge";
import { heroEyebrow, heroLead, heroTitle, primaryAction, secondaryAction, textLink } from "@/components/marketing/styles";
import { SectionContainer } from "@/components/section-container";
import { SITE_CONFIG } from "@/config/site";
import { createMetadata } from "@/lib/metadata";

const description = "Hjälp med löpande bokföring från Altura Nova: så är samarbetet tänkt och vilka underlag som behövs. Vi tar ännu inte emot redovisningsuppdrag.";

export const metadata = createMetadata("Bokföringspartner för löpande bokföring", description, { pathname: "/tjanster/redovisning" });

const mailAccounting = `mailto:${SITE_CONFIG.contact.email}?subject=${encodeURIComponent("Fråga om löpande bokföring")}`;

const statusRows = [
  { label: "Redovisningsuppdrag", value: "Tas inte emot ännu" },
  { label: "Priser", value: "Inte fastställda" },
  { label: "Frågor", value: "Välkomna via mejl och telefon" },
];

const collaboration = [
  { title: "Första kontakt", text: "Du mejlar eller ringer och berättar om företaget och vad du vill ha hjälp med. Det steget kan du ta redan i dag." },
  { title: "Genomgång av förutsättningarna", text: "Vi går tillsammans igenom företagsform, redovisningsmetod, momsperiod, räkenskapsår och hur företaget betalar och får betalt." },
  { title: "Överenskommelse om ansvar och underlag", text: "Vi kommer överens om vem som gör vad, hur underlagen lämnas och när. Inga underlag skickas innan det är klart." },
  { title: "Löpande bokföring och avstämning", text: "Affärshändelserna ska bokföras med granskning före bokföring, och bokföringen ska stämmas av mot företagets bankkonto." },
  { title: "Uppföljning", text: "Du ska kunna följa ekonomin i huvudbok, momsunderlag, resultat och balans, och se underlaget bakom varje verifikation." },
];

const documents = [
  { title: "Kvitton för inköp", text: "Även inköp du har betalat privat för företaget." },
  { title: "Leverantörsfakturor", text: "Fakturor som företaget har fått, betalda eller obetalda." },
  { title: "Kundfakturor och försäljning", text: "Fakturor du har skickat och andra underlag för försäljningen." },
  { title: "Kontoutdrag", text: "För företagets bankkonton och eventuella företagskort, för hela perioden." },
  { title: "Avtal", text: "Till exempel om hyra, leasing eller lån, när de påverkar bokföringen." },
  { title: "Tidigare bokföring", text: "Senaste bokslut eller deklaration, om företaget har bokfört tidigare." },
];

// Planned, not an offer. Each step carries one concrete example taken from the
// shared synthetic example on /hubben/exempel.
const month = [
  {
    who: "Du lämnar",
    title: "Månadens underlag",
    text: "Kvitton, leverantörsfakturor, kundfakturor och kontoutdraget för företagets bankkonto, på det sätt vi har kommit överens om.",
    example: "Kvittot på 125 kronor för förbrukningsmaterial som betalades från företagskontot, och kontoutdraget där betalningen syns.",
  },
  {
    who: "Vi gör",
    title: "Bokföring, granskning och avstämning",
    text: "Affärshändelserna bokförs som verifikationer, granskas före bokföring och stäms av mot bankkontot.",
    example: "Kvittot bokförs med 100 kronor på 5460 Förbrukningsmaterial, 25 kronor i ingående moms på 2641 och 125 kronor från företagskontot 1930.",
  },
  {
    who: "Du får tillbaka",
    title: "Rapporter och frågor",
    text: "Huvudbok, momsunderlag, resultat och balans för perioden, och frågor om det som behöver kompletteras.",
    example: "Resultatrapporten visar 100 kronor i kostnad och momsunderlaget 25 kronor i ruta 48. Saknas ett kvitto får du en fråga om just den betalningen.",
  },
];

const faqs = [
  {
    question: "Tar Altura Nova emot redovisningsuppdrag i dag?",
    answer: "Inte ännu. Upplägget är under uppbyggnad och beslutet om att ta emot redovisningsuppdrag återstår. Du kan redan nu kontakta oss med frågor om hur ni samlar underlag, fördelar ansvar och följer upp ekonomin.",
  },
  {
    question: "Vad kostar redovisningen?",
    answer: "Det finns inga fastställda priser för redovisningen ännu.",
  },
  {
    question: "Hur lämnar jag mina bokföringsunderlag?",
    answer: "Vänta med att skicka bokföringsunderlag tills vi har kommit överens om hur de ska lämnas.",
  },
  {
    question: "Vem ansvarar för bokföringen om jag anlitar en bokföringspartner?",
    answer: "Företaget är fortfarande ansvarigt för sin bokföring, även när någon annan gör arbetet. Därför behöver det vara tydligt vem som gör vad och hur underlagen lämnas.",
  },
  {
    question: "Vad är bra att berätta när jag hör av mig?",
    answer: "Vilken företagsform du har, om du använder kontantmetoden eller faktureringsmetoden, din momsperiod, ungefär hur många underlag du har per månad och hur du sköter bokföringen i dag.",
  },
  {
    question: "Hur hänger redovisningen ihop med Hubben?",
    answer: "Altura Nova Hub är bokföringssystemet där underlag, verifikationer och rapporter hänger ihop. Hubben finns i förhandsversion och är ännu inte öppen för nya företag.",
  },
];

export default function AccountingServicePage() {
  return (
    <>
      <section className="border-b border-[var(--altura-line)] bg-[var(--altura-paper)] py-10 lg:py-16">
        <SectionContainer>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:items-end lg:gap-16">
            <div>
              <p className={heroEyebrow}>
                Redovisning <StatusBadge status="building" className="tracking-normal normal-case" />
              </p>
              <h1 className={`${heroTitle} max-w-[15ch]`}>
                Bokföringspartner för dig som <span className="text-[var(--altura-green)]">driver företag</span>
              </h1>
              <p className={heroLead}>
                Du lämnar underlagen, vi bokför, granskar och stämmer av, och du får tillbaka rapporter du kan följa ända ner till kvittot. Så är hjälpen med löpande bokföring tänkt att fungera hos Altura Nova.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a href={mailAccounting} className={primaryAction}>
                  Mejla en fråga <span aria-hidden="true" className="altura-menu-arrow">→</span>
                </a>
                <a href={SITE_CONFIG.contact.phoneHref} className={secondaryAction}>Ring {SITE_CONFIG.contact.phoneDisplay}</a>
              </div>
              <p className="mt-4 max-w-[50ch] text-sm leading-6 text-[var(--altura-ink-muted)]">
                <strong className="font-semibold text-[var(--altura-graphite)]">Vi tar ännu inte emot redovisningsuppdrag</strong>, och priserna är inte fastställda. Frågor är välkomna.
              </p>
            </div>
            <aside aria-labelledby="vem" className="rounded-3xl border border-[var(--altura-line)] bg-white p-6 sm:p-7">
              <div className="flex items-center gap-4">
                <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[var(--altura-green)] font-serif text-lg tracking-wide text-white">AH</span>
                <div>
                  <h2 id="vem" className="font-semibold">Albin Holmberg</h2>
                  <p className="text-sm text-[var(--altura-ink-muted)]">Driver Altura Nova</p>
                </div>
              </div>
              <p className="mt-5 leading-7 text-[var(--altura-ink-muted)]">
                Du har kontakt med den som bygger både redovisningsupplägget och bokföringssystemet Altura Nova Hub, så tjänsten och systemet utgår från samma arbetssätt.
              </p>
              <dl className="mt-5 divide-y divide-[var(--altura-line)] border-t border-[var(--altura-line)] text-sm">
                {statusRows.map((row) => (
                  <div key={row.label} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
                    <dt className="text-[var(--altura-ink-muted)]">{row.label}</dt>
                    <dd className="font-semibold">{row.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-sm leading-6"><Link href="/om" className={textLink}>Mer om Altura Nova</Link></p>
            </aside>
          </div>
        </SectionContainer>
      </section>

      <SectionContainer className="space-y-16 py-12 sm:py-16">
        <section aria-labelledby="vem-kan-hjalpa" className="max-w-3xl">
          <h2 id="vem-kan-hjalpa" className="text-3xl font-semibold tracking-tight">Vem kan hjälpa mig med löpande bokföring?</h2>
          <p className="mt-4 text-lg leading-8 text-[var(--altura-ink-muted)]">
            En bokföringspartner, till exempel en redovisningsbyrå, kan sköta hela den löpande bokföringen eller delar av den. Du kan också bokföra själv i ett bokföringssystem, eller kombinera: du lämnar och sorterar underlagen, och partnern bokför, stämmer av och följer upp.
          </p>
          <p className="mt-4 leading-7 text-[var(--altura-ink-muted)]">
            Oavsett vem som gör arbetet behöver underlagen komma in i tid och ansvaret vara tydligt fördelat. Altura Nova bygger upp ett upplägg för den sortens samarbete men tar ännu inte emot uppdrag.
          </p>
        </section>

        <section id="manad" aria-labelledby="manad-rubrik" className="scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-3xl">
              <p><StatusBadge status="planned" /></p>
              <h2 id="manad-rubrik" className="mt-3 text-3xl font-semibold tracking-tight">Så kan en månad se ut</h2>
              <p className="mt-4 text-lg leading-8 text-[var(--altura-ink-muted)]">
                Ett planerat upplägg i tre steg. Exemplen följer samma fiktiva kvitto genom hela månaden.
              </p>
            </div>
            <Link href="/hubben/exempel" className={`${textLink} text-sm`}>Följ kvittot i Hubben</Link>
          </div>
          <ol className="altura-month mt-10 grid gap-5 lg:grid-cols-3 lg:gap-6">
            {month.map((step, index) => (
              <li key={step.who} className="altura-month-step relative flex flex-col rounded-3xl border border-[var(--altura-line)] bg-white p-6 sm:p-7">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className={`flex size-10 items-center justify-center rounded-full text-sm font-semibold ${index === 1 ? "bg-[var(--altura-green)] text-white" : "border border-[#d3cdbf] text-[var(--altura-green)]"}`}>{index + 1}</span>
                  <p className="text-sm font-semibold tracking-[0.14em] text-[var(--altura-green)] uppercase">{step.who}</p>
                </div>
                <h3 className="mt-5 text-xl font-semibold tracking-tight">{step.title}</h3>
                <p className="mt-2 flex-1 leading-7 text-[var(--altura-ink-muted)]">{step.text}</p>
                <div className="mt-6 rounded-2xl bg-[var(--altura-paper)] p-4">
                  <p className="text-xs font-semibold tracking-[0.14em] text-[var(--altura-graphite)] uppercase">Exempel</p>
                  <p className="mt-1.5 text-sm leading-6 text-[var(--altura-ink-muted)]">{step.example}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-5 max-w-2xl text-sm leading-6 text-[var(--altura-ink-muted)]">
            Upplägget kan ändras innan vi börjar ta emot redovisningsuppdrag. Företaget är alltid ansvarigt för sin bokföring, även när någon annan gör arbetet.
          </p>
        </section>

        <section id="samarbete" aria-labelledby="samarbete-rubrik" className="scroll-mt-24">
          <div className="max-w-3xl">
            <p><StatusBadge status="planned" /></p>
            <h2 id="samarbete-rubrik" className="mt-3 text-3xl font-semibold tracking-tight">Hur skulle ett samarbete gå till?</h2>
            <p className="mt-4 text-lg leading-8 text-[var(--altura-ink-muted)]">
              Det här är det planerade upplägget. Det kan ändras innan vi börjar ta emot redovisningsuppdrag.
            </p>
          </div>
          <ol className="mt-8 divide-y divide-[#e3dfd5] rounded-2xl border border-[#e3dfd5] bg-white">
            {collaboration.map((step, index) => (
              <li key={step.title} className="grid grid-cols-[2rem_1fr] gap-x-4 gap-y-1 p-5 sm:p-6 md:grid-cols-[2rem_16rem_1fr] md:items-baseline">
                <span aria-hidden="true" className={`row-span-2 flex size-8 items-center justify-center rounded-full text-sm font-semibold md:row-span-1 ${index === 0 ? "bg-[var(--altura-green)] text-white" : "border border-[#d3cdbf] text-[var(--altura-green)]"}`}>{index + 1}</span>
                <h3 className="text-lg font-semibold">{step.title}</h3>
                <p className="leading-7 text-[var(--altura-ink-muted)]">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="underlag" aria-labelledby="underlag-rubrik" className="scroll-mt-24">
          <div className="max-w-3xl">
            <h2 id="underlag-rubrik" className="text-3xl font-semibold tracking-tight">Vilka underlag behövs för den löpande bokföringen?</h2>
            <p className="mt-4 text-lg leading-8 text-[var(--altura-ink-muted)]">
              Varje affärshändelse behöver ett underlag som visar vad som har hänt. Det här behövs normalt, oavsett vem som bokför.
            </p>
          </div>
          <ul className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {documents.map((item) => (
              <li key={item.title} className="flex gap-3 border-t border-[#e3dfd5] pt-4">
                <span aria-hidden="true" className="mt-0.5 font-bold text-[var(--altura-green)]">✓</span>
                <div>
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="mt-1 leading-7 text-[var(--altura-ink-muted)]">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <FaqSection id="vanliga-fragor" title="Vanliga frågor om redovisningen" items={faqs} />

        <section aria-labelledby="kontakt-rubrik" className="flex flex-col gap-6 rounded-3xl bg-[var(--altura-green-light)] p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h2 id="kontakt-rubrik" className="text-2xl font-semibold tracking-tight">Har du en fråga om löpande bokföring?</h2>
            <p className="mt-2 leading-7 text-[var(--altura-ink-muted)]">Mejla eller ring Altura Nova om underlag, ansvar och uppföljning. Vänta med att skicka bokföringsunderlag tills vi har kommit överens om hur de ska lämnas.</p>
          </div>
          <div className="md:max-w-sm">
            <div className="flex flex-wrap gap-3">
              <a href={mailAccounting} className={primaryAction}>Mejla en fråga</a>
              <a href={SITE_CONFIG.contact.phoneHref} className={secondaryAction}>Ring {SITE_CONFIG.contact.phoneDisplay}</a>
            </div>
            <p className="mt-3 text-sm leading-6 text-[var(--altura-ink-muted)]">Vi tar ännu inte emot redovisningsuppdrag. Priserna är inte fastställda.</p>
          </div>
        </section>
      </SectionContainer>
    </>
  );
}
