import Link from "next/link";
import { HubCard, HubShell, StatCard } from "@/components/hub/ui";
import { getAccountingOverview } from "@/src/lib/hub-accounting-server";

export default async function HubDashboardPage() {
  const overview = await getAccountingOverview();
  const hasAccountingData = overview.runtimeEnabled && overview.databaseReady;

  return (
    <HubShell
      title="Översikt"
      description={`Ekonomiarbetsyta för ${overview.organization.name}.`}
      actions={
        <div className="flex flex-wrap gap-3">
          <Link href="/hub/bokforing" className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-[#0B0B0C] px-5 py-3 text-sm font-medium text-white transition duration-200 hover:opacity-90">
            Öppna bokföring
          </Link>
          <Link href="/hub/dokument" className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-black/10 bg-[var(--hub-card)] px-5 py-3 text-sm font-medium text-[var(--hub-text)] transition hover:bg-[var(--hub-input)]">
            Öppna underlag
          </Link>
        </div>
      }
    >
      <section className="overflow-hidden rounded-[1.8rem] bg-[var(--hub-panel)] text-[var(--hub-panel-contrast)] shadow-[0_32px_80px_-54px_rgba(0,0,0,0.65)]">
        <div className="grid gap-6 p-6 md:p-8 xl:grid-cols-[1.3fr_0.7fr] xl:items-end">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-[var(--hub-accent)]">Altura Nova Hub</p>
            <h2 className="mt-3 max-w-2xl text-2xl font-semibold tracking-[-0.04em] md:text-3xl">
              Börja med underlaget och bokför varje affärshändelse i rätt ordning.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--hub-panel-muted)]">
              Bokföring är huvudområdet. Utkast påverkar inte rapporter; bara bokförda verifikationer kan bli underlag för framtida rapporter.
            </p>
          </div>
          <div className="rounded-[1.4rem] border border-white/10 bg-white/[0.07] p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-[var(--hub-accent)]">Företag</p>
            <p className="mt-2 text-lg font-semibold">{overview.organization.name}</p>
            <p className="mt-2 text-sm leading-6 text-[var(--hub-panel-muted)]">
              Företagsväxling och räkenskapsår visas här när stöd för flera företag har byggts och granskats.
            </p>
          </div>
        </div>
      </section>

      {hasAccountingData ? (
        <section aria-labelledby="accounting-status-heading">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 id="accounting-status-heading" className="text-lg font-semibold text-[var(--hub-text)]">Bokföringsstatus</h2>
            <Link href="/hub/bokforing" className="text-sm font-medium text-[var(--hub-accent-strong)]">Visa bokföring</Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Att granska" value={overview.stats.needsReview} hint="utkast" />
            <StatCard label="Godkända" value={overview.stats.readyToPost} hint="redo att bokföra" />
            <StatCard label="Bokförda" value={overview.stats.posted} hint="verifikationer" />
            <StatCard label="Öppna" value={overview.stats.openPeriods} hint="perioder" />
          </div>
        </section>
      ) : (
        <HubCard>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-[var(--hub-accent-strong)]">Rapporter och saldon</p>
          <h2 className="mt-2 text-xl font-semibold text-[var(--hub-text)]">Inga bokförda uppgifter att visa ännu</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--hub-muted)]">
            Resultat, balans, bank/kassa och moms visas först när de kan räknas från bokförda verifikationer. Förhandsläget skapar inga siffror och påverkar inte rapporter.
          </p>
        </HubCard>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <HubCard>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-[var(--hub-accent-strong)]">Nästa steg</p>
          <h2 className="mt-2 text-xl font-semibold text-[var(--hub-text)]">Direkt kontering</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--hub-muted)]">
            Den nuvarande bokföringssidan är en tydligt avgränsad förhandsversion. Den ersätts stegvis av direkt kontering med konto, debet, kredit och moms innan den används för verklig bokföring.
          </p>
          <Link href="/hub/bokforing" className="mt-5 inline-flex text-sm font-medium text-[var(--hub-accent-strong)]">Till bokföring →</Link>
        </HubCard>
        <HubCard>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-[var(--hub-accent-strong)]">Underlag</p>
          <h2 className="mt-2 text-xl font-semibold text-[var(--hub-text)]">Samla verifikat på ett ställe</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--hub-muted)]">
            Kvitton, fakturor och andra dokument hanteras i underlagsarkivet. Kopplingen till bokförda verifikationer byggs först med bevarandekrav och företagsavgränsning på plats.
          </p>
          <Link href="/hub/dokument" className="mt-5 inline-flex text-sm font-medium text-[var(--hub-accent-strong)]">Till underlag →</Link>
        </HubCard>
      </div>
    </HubShell>
  );
}
