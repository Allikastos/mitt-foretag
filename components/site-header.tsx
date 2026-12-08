"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE_CONFIG } from "@/config/site";
import { navigationItems } from "@/lib/site";
import { SectionContainer } from "./section-container";

function isActivePath(pathname: string, href: string) {
  const path = href.split("#")[0];
  return path !== "/" && (pathname === path || pathname.startsWith(path + "/"));
}

export function SiteHeader() {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);

  function menuLinks() {
    return navigationItems.map((item) => (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setIsMenuOpen(false)}
        aria-current={isActivePath(pathname, item.href) ? "page" : undefined}
        className="altura-menu-link flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium hover:bg-[var(--altura-indigo-light)] hover:text-[var(--altura-indigo)] aria-[current=page]:bg-[var(--altura-indigo-light)] aria-[current=page]:font-semibold aria-[current=page]:text-[var(--altura-indigo)]"
      >
        {item.label}
        <span aria-hidden="true" className="altura-menu-arrow ml-auto">→</span>
      </Link>
    ));
  }

  return (
    <header
      className="sticky top-0 z-40 border-b border-[#dadbe7] bg-[var(--altura-paper)] text-[var(--altura-graphite)]"
      onKeyDown={(event) => {
        if (event.key === "Escape" && isMenuOpen) {
          setIsMenuOpen(false);
          menuToggle.current?.focus();
        }
      }}
    >
      <SectionContainer className="py-3">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" aria-current={pathname === "/" ? "page" : undefined} className="altura-menu-link flex min-w-0 items-center rounded-md leading-none" onClick={() => setIsMenuOpen(false)}>
            <Image src={SITE_CONFIG.logoPath} alt={SITE_CONFIG.name} width={224} height={56} priority className="h-9 w-auto md:h-10" />
          </Link>

          <nav aria-label="Huvudmeny" className="hidden items-center gap-1 lg:flex">{menuLinks()}</nav>

          <div className="flex items-center gap-2">
            <Link
              href="/kontakt"
              aria-current={pathname === "/kontakt" ? "page" : undefined}
              onClick={() => setIsMenuOpen(false)}
              className="altura-menu-link hidden min-h-11 items-center justify-center rounded-full bg-[var(--altura-indigo)] px-5 text-sm font-semibold text-white hover:bg-[#292e63] sm:inline-flex"
            >
              {SITE_CONFIG.cta.primaryShort}
            </Link>
            <button type="button" ref={menuToggle} aria-expanded={isMenuOpen} aria-controls="mobile-navigation" aria-label={isMenuOpen ? "Stäng meny" : "Öppna meny"}
              onClick={() => setIsMenuOpen((open) => !open)}
              className="altura-menu-link inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#d1d2e0] bg-white px-3 text-sm font-semibold text-[var(--altura-indigo)] hover:bg-[var(--altura-indigo-light)] lg:hidden"
            >
              <span>{isMenuOpen ? "Stäng" : "Meny"}</span>
              <span aria-hidden="true" className="text-lg leading-none">{isMenuOpen ? "×" : "☰"}</span>
            </button>
          </div>
        </div>

        <nav id="mobile-navigation" aria-label="Mobilmeny" className={isMenuOpen ? "mt-3 space-y-1 rounded-xl border border-[#dadbe7] bg-white p-2 lg:hidden" : "hidden"}>
          {menuLinks()}
          <Link href="/kontakt" onClick={() => setIsMenuOpen(false)}
            aria-current={pathname === "/kontakt" ? "page" : undefined}
            className="altura-menu-link flex min-h-11 items-center gap-2 rounded-lg px-3 font-semibold text-[var(--altura-indigo)] hover:bg-[var(--altura-indigo-light)] aria-[current=page]:bg-[var(--altura-indigo-light)] sm:hidden"
          >
            {SITE_CONFIG.cta.primaryShort} <span aria-hidden="true" className="altura-menu-arrow ml-auto">→</span>
          </Link>
        </nav>
      </SectionContainer>
    </header>
  );
}
