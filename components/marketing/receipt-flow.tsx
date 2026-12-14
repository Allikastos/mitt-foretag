"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { textLink } from "@/components/marketing/styles";

// The shared synthetic example (components/marketing/hub-example.ts), the same
// verification that /hubben and /hubben/exempel show.
type Step = { title: string; text: string; visual: ReactNode };

const row = "flex items-baseline justify-between gap-4 py-2";
const muted = "text-[var(--altura-ink-muted)]";

const steps: Step[] = [
  {
    title: "Kvittot sparas som underlag",
    text: "Ett fiktivt kvitto på 125 kronor för förbrukningsmaterial, betalt från företagskontot, laddas upp som original.",
    visual: (
      <dl className="mx-auto max-w-[17rem] rounded-md border border-dashed border-[#d3cdbf] bg-white px-5 py-4 font-mono text-xs shadow-[0_1px_0_#e3dfd5]">
        <div className="pb-2 text-center font-semibold tracking-[0.2em] uppercase">Kvitto</div>
        <div className={`${row} border-t border-dashed border-[#e3dfd5]`}><dt>Förbrukningsmaterial</dt><dd className="tabular-nums">125,00 kr</dd></div>
        <div className={row}><dt className={muted}>varav moms 25 %</dt><dd className={`${muted} tabular-nums`}>25,00 kr</dd></div>
        <div className={`${row} border-t border-dashed border-[#e3dfd5]`}><dt className={muted}>Betalt</dt><dd>företagskontot</dd></div>
      </dl>
    ),
  },
  {
    title: "Du konterar i ett utkast",
    text: "Kostnaden och momsen bokas i debet och betalningen i kredit på företagskontot 1930. Summeringen visar när debet och kredit är lika.",
    visual: (
      <div className="rounded-xl border border-[#e3dfd5] bg-white text-xs sm:text-sm">
        <dl className="divide-y divide-[#efece5] px-4">
          <div className={row}><dt><span className="font-mono font-semibold">5460</span> <span className={muted}>Förbrukningsmaterial</span></dt><dd className="tabular-nums">100,00 debet</dd></div>
          <div className={row}><dt><span className="font-mono font-semibold">2641</span> <span className={muted}>Ingående moms</span></dt><dd className="tabular-nums">25,00 debet</dd></div>
          <div className={row}><dt><span className="font-mono font-semibold">1930</span> <span className={muted}>Företagskonto</span></dt><dd className="tabular-nums">125,00 kredit</dd></div>
        </dl>
        <p className="flex items-center justify-between gap-3 rounded-b-xl border-t border-[#e3dfd5] bg-[var(--altura-paper)] px-4 py-2.5 font-semibold">
          <span>Debet och kredit</span>
          <span className="text-[var(--altura-green)]">Balanserar</span>
        </p>
      </div>
    ),
  },
  {
    title: "Utkastet granskas och blir en verifikation",
    text: "Efter granskning bokförs utkastet som verifikation A1. Raderna är sedan skrivskyddade och kvittot nås direkt från verifikationen.",
    visual: (
      <dl className="rounded-xl border border-[#e3dfd5] bg-white px-4 py-3 text-xs sm:text-sm">
        <div className={row}><dt className="text-base font-semibold">Verifikation A1</dt><dd className="rounded-full bg-[var(--altura-green-light)] px-2.5 py-0.5 text-xs font-semibold text-[var(--altura-green)]">Bokförd</dd></div>
        <div className={`${row} border-t border-[#efece5]`}><dt className={muted}>Rader</dt><dd>Skrivskyddade</dd></div>
        <div className={`${row} border-t border-[#efece5]`}><dt className={muted}>Originalunderlag</dt><dd className="font-semibold">Kvittot är kopplat</dd></div>
      </dl>
    ),
  },
  {
    title: "Raderna syns i rapporterna",
    text: "Resultatrapporten visar kostnaden på 5460, och momsunderlaget visar den ingående momsen i ruta 48. Från rapporten går det att följa posten tillbaka till kvittot.",
    visual: (
      <div className="grid gap-3 text-xs sm:grid-cols-2 sm:text-sm">
        <dl className="rounded-xl border border-[#e3dfd5] bg-white px-4 py-3">
          <dt className="font-semibold">Resultatrapport</dt>
          <dd className={`${row} border-t border-[#efece5] mt-2`}><span className={muted}>Kostnader</span><span /></dd>
          <dd className={`${row} border-t border-[#efece5]`}><span className="font-mono">5460</span><span className="tabular-nums">100,00 kr</span></dd>
        </dl>
        <dl className="rounded-xl border border-[#e3dfd5] bg-white px-4 py-3">
          <dt className="font-semibold">Momsunderlag</dt>
          <dd className={`${row} border-t border-[#efece5] mt-2`}><span className={muted}>Ruta 48, ingående moms</span><span /></dd>
          <dd className={`${row} border-t border-[#efece5]`}><span className="font-mono">2641</span><span className="tabular-nums">25,00 kr</span></dd>
        </dl>
      </div>
    ),
  },
];

// Marks the step that sits around the middle of the viewport. Without the
// script, or before it runs, every step keeps its normal style.
export function ReceiptFlow() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = root.current;
    if (!section || !("IntersectionObserver" in window)) return;
    const items = [...section.querySelectorAll<HTMLElement>("[data-flow-step]")];
    const markers = [...section.querySelectorAll<HTMLElement>("[data-flow-marker]")];

    const activate = (index: number) => {
      items.forEach((item, i) => item.toggleAttribute("data-active", i === index));
      markers.forEach((marker, i) => marker.toggleAttribute("data-active", i === index));
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) activate(items.indexOf(entry.target as HTMLElement));
        }
      },
      { rootMargin: "-40% 0px -45% 0px" },
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={root} aria-labelledby="flode" className="border-b border-[#e3dfd5] py-14 sm:py-20">
      <div data-reveal className="mx-auto grid w-full max-w-[1180px] gap-10 px-6 sm:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14 lg:px-10">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="text-sm font-semibold tracking-[0.16em] text-[var(--altura-green)] uppercase">Från kvitto till rapport</p>
          <h2 id="flode" className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Så hänger bokföringen ihop i Altura Nova Hub</h2>
          <p className="mt-4 max-w-[42ch] leading-7 text-[var(--altura-ink-muted)]">
            Ett kvitto följer med hela vägen till rapporterna. Exemplet kommer från ett syntetiskt testföretag i Hubbens testmiljö, och kvittot är fiktivt.
          </p>
          <ol aria-label="Stegen i flödet" className="altura-flow-nav mt-8 hidden space-y-1 lg:block">
            {steps.map((step, index) => (
              <li key={step.title} data-flow-marker>
                <a href={`#flode-steg-${index + 1}`} className="altura-menu-link flex items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium hover:bg-[var(--altura-green-light)]">
                  <span aria-hidden="true" className="altura-flow-number flex size-7 shrink-0 items-center justify-center rounded-full border border-[#d3cdbf] text-xs font-semibold text-[var(--altura-green)]">{index + 1}</span>
                  {step.title}
                </a>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm leading-6 text-[var(--altura-ink-muted)]">
            Hubben finns i förhandsversion och är ännu inte öppen för nya företag. <Link href="/hubben/exempel" className={textLink}>Se hur Hubben fungerar</Link>
          </p>
        </div>

        <ol className="space-y-5">
          {steps.map((step, index) => (
            <li
              key={step.title}
              id={`flode-steg-${index + 1}`}
              data-flow-step
              className="altura-flow-step scroll-mt-28 rounded-3xl border border-[#e3dfd5] bg-white/70 p-5 sm:p-7"
            >
              <div className="flex gap-4">
                <span aria-hidden="true" className="altura-flow-number flex size-8 shrink-0 items-center justify-center rounded-full border border-[#d3cdbf] text-sm font-semibold text-[var(--altura-green)]">{index + 1}</span>
                <div>
                  <h3 className="text-xl font-semibold tracking-tight">{step.title}</h3>
                  <p className="mt-2 leading-7 text-[var(--altura-ink-muted)]">{step.text}</p>
                </div>
              </div>
              <div className="mt-5 rounded-2xl bg-[var(--altura-paper)] p-4 sm:ml-12 sm:p-5">{step.visual}</div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
