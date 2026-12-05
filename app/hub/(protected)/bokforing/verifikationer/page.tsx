import Link from "next/link";
import { requireHubContext } from "@/src/lib/hub-server";
import { hasAccountingCapability } from "@/src/lib/hub/accounting/access";
import { hubFeatureFlags } from "@/src/lib/hub/feature-flags";

const path = "/hub/bokforing/verifikationer";
const size = 25;
export default async function JournalRegister({ searchParams }: {
  searchParams: Promise<{ q?: string; sida?: string }>;
}) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 120);
  const page = Math.max(1, Math.min(1000000, Number.parseInt(params.sida ?? "1", 10) || 1));
  const { supabase, organization, membership } = await requireHubContext();
  let query = supabase.from("journal_entries").select("id, posted_on, journal_series, journal_number, description", {count:"exact"})
    .eq("organization_id", organization.id);
  const number = /^([a-z]+)?\s*(\d+)$/i.exec(q);
  if (number) {
    query = query.eq("journal_number", Math.min(Number(number[2]), 2147483647));
    if (number[1]) query = query.eq("journal_series", number[1].toUpperCase());
  } else if (q) {
    query = query.ilike("description", "%" + q.replace(/[\\%_]/g, "\\$&") + "%");
  }
  const { data, error, count } = await query.order("posted_on", {ascending:false}).order("journal_series")
    .order("journal_number", {ascending:false}).order("id").range((page-1)*size, page*size-1);
  if (error) throw new Error("Verifikationsregistret kunde inte läsas.");
  const href = (n: number) => path + "?" + new URLSearchParams({q, sida:String(n)});
  return <main className="min-w-0 rounded-xl border bg-white p-4 md:p-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Verifikationsregister</h1>
      {hubFeatureFlags.accounting && hubFeatureFlags.safeMutations && hasAccountingCapability(membership.role,"create_draft") &&
        <Link className="rounded bg-stone-900 px-4 py-2 text-sm text-white" href="/hub/bokforing/ny">Ny verifikation</Link>}
    </header>
    <form className="my-4 flex flex-wrap items-end gap-2 text-sm"><label>Sök beskrivning eller nummer<input name="q" defaultValue={q} placeholder="Exempelvis A1" className="block rounded border px-2 py-1.5"/></label><button className="rounded border px-3 py-1.5">Sök</button></form>
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-y bg-stone-100"><tr>
      {["Datum","Serie","Nummer","Beskrivning","Status"].map(t => <th className="p-2" key={t}>{t}</th>)}
    </tr></thead><tbody>{data.map(entry => <tr key={entry.id} className="border-b"><td className="whitespace-nowrap p-2">{entry.posted_on}</td><td className="p-2">{entry.journal_series}</td>
      <td className="p-2 tabular-nums"><Link className="underline" aria-label={`Öppna ${entry.journal_series}${entry.journal_number}, ${entry.posted_on}`} href={`/hub/bokforing/verifikation/${entry.id}`}>{entry.journal_number}</Link></td>
      <td className="p-2">{entry.description}</td><td className="p-2">Bokförd</td></tr>)}</tbody></table></div>
    {!data.length && <p className="py-4">Inga bokförda verifikationer i urvalet.</p>}
    <nav aria-label="Registersidor" className="mt-4 flex gap-4 text-sm"><span>{count ?? 0} träffar · Sida {page}</span>
      {page > 1 && <Link href={href(page-1)}>Föregående</Link>}{page*size < (count ?? 0) && <Link href={href(page+1)}>Nästa</Link>}</nav>
  </main>;
}
