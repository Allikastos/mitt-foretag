import Link from "next/link";
import { primaryAction, textLink } from "@/components/marketing/styles";
import { SectionContainer } from "@/components/section-container";

// Shown inside the public site's header and footer when a public page calls
// notFound(), for example an unpublished guide or an old guide address.
export default function MarketingNotFound() {
  return (
    <SectionContainer className="space-y-6 py-16 sm:py-24">
      <p className="text-sm font-semibold tracking-[0.16em] text-[var(--altura-green)] uppercase">404</p>
      <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Sidan finns inte</h1>
      <p className="max-w-xl text-lg leading-8 text-[var(--altura-ink-muted)]">Adressen kan vara felskriven, eller så har sidan flyttats eller tagits bort.</p>
      <Link href="/" className={primaryAction}>Till startsidan</Link>
      <nav aria-label="Vanliga sidor">
        <ul className="flex flex-wrap gap-x-6 gap-y-3">
          <li><Link href="/tjanster/redovisning" className={textLink}>Redovisning</Link></li>
          <li><Link href="/hubben" className={textLink}>Hubben</Link></li>
          <li><Link href="/blogg" className={textLink}>Ekonomiguider</Link></li>
          <li><Link href="/kontakt" className={textLink}>Kontakt</Link></li>
        </ul>
      </nav>
    </SectionContainer>
  );
}
