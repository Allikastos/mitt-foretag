"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Lets every [data-reveal] block inside fade up once when it scrolls into
// view. The server HTML is fully visible: blocks are hidden only after this
// script runs, motion is allowed and the block is entirely below the fold.
export function ScrollReveal({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = root.current;
    if (!container) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;

    const blocks = [...container.querySelectorAll<HTMLElement>("[data-reveal]")];
    for (const block of blocks) {
      // Anything already on screen stays as it is, so nothing blinks after load.
      if (block.getBoundingClientRect().top < window.innerHeight) block.setAttribute("data-revealed", "");
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-revealed", "");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );

    for (const block of blocks) if (!block.hasAttribute("data-revealed")) observer.observe(block);
    container.classList.add("altura-reveal-ready");

    return () => {
      observer.disconnect();
      container.classList.remove("altura-reveal-ready");
      for (const block of blocks) block.setAttribute("data-revealed", "");
    };
  }, []);

  return <div ref={root}>{children}</div>;
}
