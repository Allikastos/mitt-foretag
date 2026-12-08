import Image, { getImageProps } from "next/image";

const description = "Verifikation A2 i Hubben. Det fiktiva kvittot för kontorsmaterial är kopplat som originalunderlag.";

export function VoucherPreview({ preload = false }: { preload?: boolean }) {
  const { props: mobile } = getImageProps({
    src: "/bilder/hub-verifikation-mobil.png",
    width: 352,
    height: 440,
    sizes: "calc(100vw - 72px)",
    alt: description,
  });

  return (
    <figure className="min-w-0 rounded-3xl border border-[#dcddef] bg-[var(--altura-indigo-light)] p-3 sm:p-5">
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[var(--altura-indigo)]">
        <span className="text-sm font-semibold">Altura Nova Hub</span>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-medium">Förhandsversion</span>
      </figcaption>
      <picture>
        <source media="(max-width: 639px)" srcSet={mobile.srcSet} sizes={mobile.sizes} />
        <Image
          src="/bilder/hub-verifikation-dator.png"
          width={834}
          height={642}
          sizes="(min-width: 1280px) 700px, (min-width: 1024px) 55vw, 90vw"
          alt={description}
          loading={preload ? "eager" : undefined}
          fetchPriority={preload ? "high" : undefined}
          className="h-auto w-full rounded-xl border border-[#dcdce7] bg-white"
        />
      </picture>
      <p className="mt-3 px-1 text-sm leading-5 text-[var(--altura-ink-muted)]">Syntetisk verifikation med fiktivt kvitto.</p>
    </figure>
  );
}
