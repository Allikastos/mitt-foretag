import Link from "next/link";
import { SectionContainer } from "@/components/section-container";
import { createMetadata } from "@/lib/metadata";

const description = "Altura Nova drivs av Albin Holmberg och utvecklar ett digitalt redovisningsupplägg och arbetsytan Altura Nova Hub.";

export const metadata = createMetadata("Om Altura Nova", description, { pathname: "/om" });

export default function AboutPage() {
  return (
    <SectionContainer className="space-y-6 py-12 sm:py-16">
      <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Om Altura Nova</h1>
      <p className="max-w-2xl text-lg leading-8 text-[var(--altura-ink-muted)]">{description}</p>
      <div className="flex flex-wrap gap-5 text-[var(--altura-indigo)]">
        <Link href="/tjanster/redovisning" className="font-semibold underline underline-offset-4">Redovisning</Link>
        <Link href="/kontakt" className="font-semibold underline underline-offset-4">Kontakt</Link>
      </div>
    </SectionContainer>
  );
}
