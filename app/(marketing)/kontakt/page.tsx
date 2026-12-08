import Link from "next/link";
import { SectionContainer } from "@/components/section-container";
import { SITE_CONFIG } from "@/config/site";
import { createMetadata } from "@/lib/metadata";

const description = "Kontakta Altura Nova för frågor om redovisning, ekonomiguider eller Hubben i förhandsversion.";

export const metadata = createMetadata("Kontakt", description, { pathname: "/kontakt" });

export default function ContactPage() {
  return (
    <SectionContainer className="space-y-6 py-12 sm:py-16">
      <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Kontakta Altura Nova</h1>
      <p className="max-w-xl text-lg leading-8 text-[var(--altura-ink-muted)]">{description}</p>
      <div className="flex flex-wrap gap-5 text-[var(--altura-indigo)]">
        <a href={`mailto:${SITE_CONFIG.contact.email}`} className="font-semibold underline underline-offset-4">{SITE_CONFIG.contact.email}</a>
        <a href={SITE_CONFIG.contact.phoneHref} className="font-semibold underline underline-offset-4">{SITE_CONFIG.contact.phoneDisplay}</a>
      </div>
      <p className="max-w-xl leading-7">Beskriv gärna vad du behöver hjälp med. Vänta med att skicka bokföringsunderlag tills vi har kommit överens om hur de ska lämnas.</p>
      <Link href="/integritet" className="text-sm font-semibold text-[var(--altura-indigo)] underline underline-offset-4">Så hanterar vi personuppgifter</Link>
    </SectionContainer>
  );
}
