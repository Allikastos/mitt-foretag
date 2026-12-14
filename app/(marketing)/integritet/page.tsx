import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { SectionContainer } from "@/components/section-container";
import { SITE_CONFIG } from "@/config/site";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata(
  "Integritetspolicy",
  "Så behandlar Altura Nova personuppgifter när du mejlar eller ringer oss och när du besöker webbplatsen.",
  { pathname: "/integritet" },
);

const headingClass = "text-xl font-semibold text-[var(--altura-graphite)]";
const linkClass = "font-semibold text-[var(--altura-green)] underline underline-offset-4";

export default function PrivacyPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Hem", href: "/" }, { label: "Integritet" }]} />
      <SectionContainer className="py-10 md:py-14">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Integritetspolicy</h1>
          <p className="mt-5 text-lg leading-8 text-[var(--altura-ink-muted)]">Altura Nova samlar bara in det som behövs för att svara på en förfrågan, förbereda ett eventuellt uppdrag och hålla webbplatsen säker.</p>
        </div>
      </SectionContainer>
      <section className="pb-12">
        <SectionContainer>
          <div className="mx-auto max-w-3xl space-y-8 rounded-[2.25rem] border border-[#e3dfd5] bg-white p-7 text-sm leading-7 text-[var(--altura-ink-muted)] md:p-10">
            <section>
              <h2 className={headingClass}>Personuppgiftsansvarig</h2>
              <p className="mt-3">Altura Nova drivs av Albin Holmberg, som ansvarar för behandlingen av personuppgifter som beskrivs här.</p>
              <div className="mt-3 rounded-[1.25rem] bg-[var(--altura-green-light)] p-5 text-[var(--altura-graphite)]">
                <p><strong className="text-[var(--altura-graphite)]">Verksamhet:</strong> Altura Nova</p>
                <p><strong className="text-[var(--altura-graphite)]">Kontaktperson:</strong> Albin Holmberg</p>
                <p><strong className="text-[var(--altura-graphite)]">E-post:</strong> <a href={`mailto:${SITE_CONFIG.contact.email}`} className={linkClass}>{SITE_CONFIG.contact.email}</a></p>
                <p><strong className="text-[var(--altura-graphite)]">Telefon:</strong> <a href={SITE_CONFIG.contact.phoneHref} className={linkClass}>{SITE_CONFIG.contact.phoneDisplay}</a></p>
              </div>
            </section>

            <section>
              <h2 className={headingClass}>Vilka uppgifter samlas in?</h2>
              <p className="mt-3">Webbplatsen har inget kontaktformulär. Du kontaktar Altura Nova via e-post till <a href={`mailto:${SITE_CONFIG.contact.email}`} className={linkClass}>{SITE_CONFIG.contact.email}</a> eller telefon på <a href={SITE_CONFIG.contact.phoneHref} className={linkClass}>{SITE_CONFIG.contact.phoneDisplay}</a>. När du mejlar eller ringer behandlas de uppgifter du själv lämnar, till exempel namn, företagsnamn, e-postadress, telefonnummer och det du skriver eller berättar. Skicka inga bokföringsunderlag eller andra handlingar förrän vi har kommit överens om hur de ska lämnas. När du besöker webbplatsen kan webbservern behandla tekniska uppgifter som IP-adress, tidpunkt och information om webbläsaren för drift och säkerhet.</p>
            </section>

            <section>
              <h2 className={headingClass}>Ändamål och rättslig grund</h2>
              <ul className="mt-3 space-y-3">
                <li><strong className="text-[var(--altura-graphite)]">Besvara och bedöma din förfrågan:</strong> behandling är nödvändig för att vidta åtgärder på din begäran innan ett eventuellt avtal ingås.</li>
                <li><strong className="text-[var(--altura-graphite)]">Följa upp dialogen och skydda tjänsten:</strong> behandling sker med stöd av berättigat intresse av att kunna kommunicera med potentiella kunder, förebygga missbruk och felsöka webbplatsen.</li>
                <li><strong className="text-[var(--altura-graphite)]">Genomföra ett uppdrag och följa lag:</strong> om du blir kund behandlas nödvändiga uppgifter för att fullgöra avtal och rättsliga skyldigheter, exempelvis bokföringskrav.</li>
              </ul>
              <p className="mt-3">Kontaktuppgifter används inte för automatiserat beslutsfattande eller profilering.</p>
            </section>

            <section>
              <h2 className={headingClass}>Lagringstid</h2>
              <p className="mt-3">En förfrågan som inte leder till ett kundförhållande raderas normalt senast tolv månader efter den senaste relevanta kontakten. Det gäller mejl i inkorgen, skickad post och arkiv samt eventuella anteckningar från samtal. Kontaktmejl gås igenom manuellt varje kvartal så att tidsgränsen hålls. Uppgifter som fortfarande behöver sparas, exempelvis för ett avtal, ett rättsligt anspråk eller en lagstadgad skyldighet, sparas så länge det krävs för respektive ändamål. Tekniska loggar behålls så kort tid som drift- och säkerhetsbehovet tillåter.</p>
            </section>

            <section>
              <h2 className={headingClass}>Leverantörer och mottagare</h2>
              <p className="mt-3">Uppgifterna delas bara när det behövs för att driva webbplatsen och svara dig. Vercel tillhandahåller webbhosting och serverdrift och behandlar de tekniska uppgifterna när du besöker webbplatsen enligt sina villkor och sin integritetspolicy. Google tillhandahåller företagets e-post genom Google Workspace, där mejl till {SITE_CONFIG.contact.email} tas emot och lagras.</p>
              <p className="mt-3">Läs mer i <a href="https://vercel.com/legal/privacy-notice" className={linkClass}>Vercels integritetspolicy</a>.</p>
            </section>

            <section>
              <h2 className={headingClass}>Överföringar utanför EU/EES</h2>
              <p className="mt-3">Vercel och Google kan behandla uppgifter utanför EU/EES, bland annat i USA. Vercel anger att överföringarna skyddas genom EU-kommissionens standardavtalsklausuler eller andra lämpliga mekanismer, och att företaget är certifierat enligt EU–US Data Privacy Framework.</p>
            </section>

            <section>
              <h2 className={headingClass}>Dina rättigheter</h2>
              <p className="mt-3">Du kan begära tillgång till dina uppgifter, rättelse, radering eller begränsning och i vissa fall invända mot behandlingen eller få uppgifter överförda. Kontakta <a href={`mailto:${SITE_CONFIG.contact.email}`} className={linkClass}>{SITE_CONFIG.contact.email}</a>. Om du anser att uppgifterna hanteras fel kan du lämna klagomål till <a href="https://www.imy.se/privatperson/utfora-arenden/lamna-ett-klagomal/" className={linkClass}>Integritetsskyddsmyndigheten (IMY)</a>.</p>
            </section>

            <section>
              <h2 className={headingClass}>Kakor och analys</h2>
              <p className="mt-3">Den publika marknadswebbplatsen använder för närvarande ingen beteendebaserad annonsering och sätter inga egna analyskakor. Om det ändras uppdateras den här informationen innan sådan behandling aktiveras.</p>
            </section>

            <p className="border-t border-[#e3dfd5] pt-5 text-xs">Senast uppdaterad 14 december 2026.</p>
          </div>
        </SectionContainer>
      </section>
    </>
  );
}
