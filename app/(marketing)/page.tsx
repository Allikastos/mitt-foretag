import Link from "next/link";
import { VoucherPreview } from "@/components/marketing/voucher-preview";
import { SectionContainer } from "@/components/section-container";
import { createMetadata } from "@/lib/metadata";

const description = "Hubben är Altura Novas arbetsyta i förhandsversion. Där kan du följa företagets ekonomi från kvitto och faktura till verifikation och rapport.";

export const metadata = createMetadata("Bokföring och redovisning", description, { pathname: "/" });

export default function HomePage() {
  return (
    <>
      <section className="border-b border-[#e2e1e9] bg-[var(--altura-paper)] py-10 lg:py-18">
        <SectionContainer className="xl:max-w-[82rem]">
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
            <div>
              <h1 className="max-w-[13ch] text-[clamp(2.85rem,5vw,5rem)] font-semibold leading-[1.01] tracking-[-0.06em]">
                Bokföring och <span className="text-[var(--altura-indigo)]">redovisning</span>
              </h1>
              <p className="mt-5 max-w-[42ch] text-base leading-relaxed text-[var(--altura-ink-muted)] sm:text-lg">{description}</p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link href="/hubben" className="altura-menu-link inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--altura-indigo)] px-5 text-sm font-semibold text-white hover:bg-[#292e63]">
                  Se Hubben <span aria-hidden="true" className="altura-menu-arrow">→</span>
                </Link>
                <Link href="/blogg" className="altura-menu-link inline-flex min-h-12 items-center rounded-full border border-[#d1d2e0] bg-white px-5 text-sm font-semibold text-[var(--altura-indigo)] hover:bg-[var(--altura-indigo-light)]">
                  Läs ekonomiguiderna
                </Link>
              </div>
              <Link href="/tjanster/redovisning" className="altura-menu-link mt-4 inline-block text-sm font-semibold text-[var(--altura-indigo)] underline underline-offset-4">Läs om redovisning</Link>
            </div>
            <VoucherPreview preload />
          </div>
        </SectionContainer>
      </section>
      <section className="py-12 sm:py-16">
        <SectionContainer>
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight">Redovisning med tydliga underlag</h2>
            <p className="mt-4 leading-7 text-[var(--altura-ink-muted)]">Redovisning är Altura Novas planerade upplägg för löpande bokföring, avstämning och uppföljning. På redovisningssidan kan du läsa om upplägget och ställa frågor.</p>
            <Link href="/tjanster/redovisning" className="altura-menu-link mt-5 inline-block text-sm font-semibold text-[var(--altura-indigo)] underline underline-offset-4">Läs om redovisningen</Link>
          </div>
        </SectionContainer>
      </section>
    </>
  );
}
