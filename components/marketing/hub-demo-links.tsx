"use client";

import { useEffect, useRef } from "react";

// On desktop, where the demo shows one view at a time, the links inside a view
// switch to the view they name and move focus to its heading. Without the
// script, or on smaller screens where all views are shown, they are ordinary
// anchors to the view further down or up the page.
export function HubDemoLinks() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const demo = marker.current?.closest<HTMLElement>(".hub-demo");
    if (!demo) return;
    const desktop = window.matchMedia("(min-width: 1024px)");

    const onClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement).closest<HTMLAnchorElement>("a[data-demo-go]");
      if (!link || !desktop.matches) return;
      const view = link.dataset.demoGo;
      const radio = demo.querySelector<HTMLInputElement>(`#vy-${view}`);
      if (!radio) return;
      event.preventDefault();
      radio.checked = true;
      demo.setAttribute("data-switched", "");
      const heading = demo.querySelector<HTMLElement>(`#exempel-${view}-rubrik`);
      heading?.focus({ preventScroll: true });
      const top = demo.getBoundingClientRect().top;
      if (top < 0) demo.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    };

    // A link such as /hubben/exempel#exempel-verifikation opens that view.
    const fromHash = () => {
      const match = /^#exempel-(rapport|verifikation|originalunderlag)$/.exec(window.location.hash);
      const radio = match && demo.querySelector<HTMLInputElement>(`#vy-${match[1]}`);
      if (!radio || radio.checked) return;
      radio.checked = true;
      if (desktop.matches) demo.scrollIntoView({ block: "start" });
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);

    const onChange = () => demo.setAttribute("data-switched", "");
    demo.addEventListener("click", onClick);
    demo.addEventListener("change", onChange);
    return () => {
      demo.removeEventListener("click", onClick);
      demo.removeEventListener("change", onChange);
      window.removeEventListener("hashchange", fromHash);
    };
  }, []);

  return <span ref={marker} hidden />;
}
