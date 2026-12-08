"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  getHubNavItems,
  hubNavAreas,
  isHubAreaActive,
  isHubPathActive,
  type HubNavItem,
} from "@/src/lib/hub/navigation";

const linkClassName =
  "altura-menu-link flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium";

function NavLink({
  item,
  pathname,
  onNavigate,
  compact = false,
}: {
  item: HubNavItem;
  pathname: string;
  onNavigate?: () => void;
  compact?: boolean;
}) {
  const active = isHubPathActive(pathname, item.href);

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={compact ? item.label : undefined}
      className={`${linkClassName} ${
        active
          ? "bg-[var(--hub-panel-active)] font-semibold text-[var(--hub-panel-active-text)] [box-shadow:inset_3px_0_currentColor]"
          : "text-[var(--hub-panel-muted)] hover:bg-[var(--hub-panel-hover)] hover:text-[var(--hub-panel-contrast)]"
      }`}
    >
      {compact ? (
        <span className="mx-auto inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-[var(--hub-panel-hover)] px-2 text-[11px] font-semibold tracking-[0.08em]">
          {item.compactLabel}
        </span>
      ) : (
        <>
          <span>{item.label}</span>
          <span aria-hidden="true" className="altura-menu-arrow ml-auto">
            →
          </span>
        </>
      )}
    </Link>
  );
}

export function HubNav({
  isCollapsed = false,
  onNavigate,
}: {
  isCollapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const [collapsedAreas, setCollapsedAreas] = useState<string[]>(() =>
    hubNavAreas
      .filter((area) => !isHubAreaActive(pathname, area))
      .map((area) => area.id),
  );

  if (isCollapsed) {
    return (
      <nav className="space-y-1.5" aria-label="Hubbnavigering">
        {getHubNavItems().map((item) => (
          <NavLink
            key={item.href}
            item={item}
            pathname={pathname}
            onNavigate={onNavigate}
            compact
          />
        ))}
      </nav>
    );
  }

  return (
    <nav className="space-y-1" aria-label="Hubbnavigering">
      {hubNavAreas.map((area) => {
        const isActive = isHubAreaActive(pathname, area);
        const isExpanded = !collapsedAreas.includes(area.id);
        const regionId = `hub-nav-area-${area.id}`;

        return (
          <section
            key={area.id}
            className={`rounded-xl border p-1 ${
              isActive ? "border-[color:var(--hub-panel-border)]" : "border-transparent"
            }`}
          >
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-controls={regionId}
              onClick={() =>
                setCollapsedAreas((current) =>
                  current.includes(area.id)
                    ? current.filter((id) => id !== area.id)
                    : [...current, area.id],
                )
              }
              className="hub-nav-group flex min-h-10 w-full items-center rounded-lg px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--hub-panel-subtle)] hover:bg-[var(--hub-panel-hover)] hover:text-[var(--hub-panel-contrast)]"
            >
              <span>{area.label}</span>
              <span aria-hidden="true" className="ml-auto text-base leading-none">
                {isExpanded ? "−" : "+"}
              </span>
            </button>
            <div id={regionId} hidden={!isExpanded} className="mt-1 space-y-1">
              {area.items.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </section>
        );
      })}
    </nav>
  );
}
