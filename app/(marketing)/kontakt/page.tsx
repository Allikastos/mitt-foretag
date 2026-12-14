import Link from "next/link";
import { card, textLink } from "@/components/marketing/styles";
import { SectionContainer } from "@/components/section-container";
import { SITE_CONFIG } from "@/config/site";
import { createMetadata } from "@/lib/metadata";

const description = "Kontakta Altura Nova för frågor om redovisning, ekonomiguider eller Hubben i förhandsversion.";

export const metadata = createMetadata("Kontakt", description, { pathname: "/kontakt" });

const contactWays = [
  { label: "E-post", value: SITE_CONFIG.contact.email, href: `mailto:${SITE_CONFIG.contact.email}` },
  { label: "Telefon", value: SITE_CONFIG.contact.phoneDisplay, href: SITE_CONFIG.contact.phoneHref },
];

export default function ContactPage() {
  return (
    <SectionContainer className="space-y-10 py-12 sm:py-16">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Kontakta Altura Nova</h1>
        <p className="mt-5 text-lg leading-8 text-[var(--altura-ink-muted)]">{description} Mejla eller ring Albin Holmberg, som driver Altura Nova.</p>
      </div>

      <ul className="grid max-w-2xl gap-4 sm:grid-cols-2">
        {contactWays.map((way) => (
          <li key={way.label}>
            <a href={way.href} className={`${card} altura-menu-link block hover:border-[var(--altura-green)] hover:bg-[var(--altura-green-light)]`}>
              <span className="block text-sm font-semibold text-[var(--altura-ink-muted)]">{way.label}</span>
              <span className="mt-1 block text-lg font-semibold break-words text-[var(--altura-green)] underline underline-offset-4">{way.value}</span>
            </a>
          </li>
        ))}
      </ul>

      <section aria-labelledby="bra-att-skriva" className="max-w-2xl">
        <h2 id="bra-att-skriva" className="text-2xl font-semibold tracking-tight">Bra att ta med</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 leading-7 text-[var(--altura-ink-muted)]">
          <li>Vilken typ av företag du har, till exempel enskild firma eller aktiebolag.</li>
          <li>Vad du vill ha hjälp med eller vill veta mer om.</li>
          <li>Om frågan gäller Hubben: om ditt företag redan har åtkomst.</li>
        </ul>
        <p className="mt-5 rounded-2xl border border-[#d3cdbf] bg-[var(--altura-green-light)] p-5 leading-7">
          Vänta med att skicka bokföringsunderlag tills vi har kommit överens om hur de ska lämnas.
        </p>
      </section>

      <p className="text-sm">
        <Link href="/integritet" className={textLink}>Så hanterar vi personuppgifter</Link>
      </p>
    </SectionContainer>
  );
}
