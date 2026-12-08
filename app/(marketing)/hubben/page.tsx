import Link from "next/link";
import { VoucherPreview } from "@/components/marketing/voucher-preview";
import { SectionContainer } from "@/components/section-container";
import { createMetadata } from "@/lib/metadata";

const description = "Se hur Altura Nova Hub knyter ihop underlag, verifikationer och rapporter. Hubben visas som en förhandsversion med syntetiska exempel.";

export const metadata = createMetadata("Altura Nova Hub – förhandsversion", description, { pathname: "/hubben" });

export default function HubPreviewPage() {
  return (
    <SectionContainer className="space-y-12 py-12 sm:py-16">
      <div className="grid items-center gap-7 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-10">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Altura Nova Hub</h1>
          <p className="mt-5 max-w-lg text-lg leading-8 text-[var(--altura-ink-muted)]">{description}</p>
          <p className="mt-4 max-w-lg leading-7">Bokföringsfunktionerna provas i avgränsade miljöer med aktivering per företag. Har du redan åtkomst kan du <Link className="font-semibold text-[var(--altura-indigo)] underline underline-offset-4" href="/hub">logga in i Hubben</Link>.</p>
        </div>
        <VoucherPreview />
      </div>
      <section id="rapporter" className="max-w-2xl scroll-mt-24">
        <h2 className="text-3xl font-semibold tracking-tight">Från underlag till rapport</h2>
        <p className="mt-4 leading-7 text-[var(--altura-ink-muted)]">I pilotflödet granskas ett konteringsutkast före bokföring. Den bokförda verifikationen kan följas till originalunderlaget, huvudboken och relevanta rapporter, som momsunderlag, resultat och balans.</p>
        <Link href="/blogg" className="mt-4 inline-block font-semibold text-[var(--altura-indigo)] underline underline-offset-4">Läs ekonomiguiderna</Link>
      </section>
    </SectionContainer>
  );
}
