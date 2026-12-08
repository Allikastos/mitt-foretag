import Link from "next/link";
import { SectionContainer } from "@/components/section-container";
import { createMetadata } from "@/lib/metadata";

const description = "Altura Nova utvecklar ett digitalt redovisningsupplägg med löpande bokföring, ordnade underlag, avstämning och tydlig uppföljning.";

export const metadata = createMetadata("Redovisning och löpande bokföring", description, { pathname: "/tjanster/redovisning" });

export default function AccountingServicePage() {
  return (
    <SectionContainer className="space-y-9 py-12 sm:py-16">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Redovisning</h1>
        <p className="mt-5 text-lg leading-8 text-[var(--altura-ink-muted)]">{description}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-[#dcdce7] bg-white p-6">
          <h2 className="text-2xl font-semibold tracking-tight">Så tar vi reda på vad som behövs</h2>
          <p className="mt-3 leading-7 text-[var(--altura-ink-muted)]">I ett första samtal går vi igenom hur ni samlar underlag, vem som ansvarar för vad och vilka rapporter ni behöver. Omfattning, start, pris och ansvar bekräftas innan ett uppdrag påbörjas.</p>
          <Link href="/kontakt" className="mt-4 inline-block font-semibold text-[var(--altura-indigo)] underline underline-offset-4">Kontakta Altura Nova</Link>
        </section>
        <section className="rounded-2xl border border-[#dcdce7] bg-white p-6">
          <h2 className="text-2xl font-semibold tracking-tight">Hubben · Förhandsversion</h2>
          <p className="mt-3 leading-7 text-[var(--altura-ink-muted)]">Se ett syntetiskt exempel på hur ett originalunderlag hänger ihop med bokföringen. Du kan också läsa våra guider om praktiska redovisningsfrågor.</p>
          <div className="mt-4 flex flex-wrap gap-4 text-[var(--altura-indigo)]">
            <Link href="/hubben" className="font-semibold underline underline-offset-4">Se Hubben</Link>
            <Link href="/blogg" className="font-semibold underline underline-offset-4">Läs ekonomiguiderna</Link>
          </div>
        </section>
      </div>
    </SectionContainer>
  );
}
