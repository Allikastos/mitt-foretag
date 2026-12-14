import { JsonLd } from "@/components/marketing/json-ld";

export type FaqItem = {
  question: string;
  answer: string;
};

// Questions and answers are plain, visible HTML next to their heading, so
// visitors, search engines and AI-based search read the same answer. The
// FAQPage data is built from the same items and never says more than the page.
export function FaqSection({ id, title, items }: { id: string; title: string; items: FaqItem[] }) {
  return (
    <section aria-labelledby={id} className="max-w-3xl">
      <h2 id={id} className="text-3xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-6 divide-y divide-[#e3dfd5] border-y border-[#e3dfd5]">
        {items.map((item) => (
          <div key={item.question} className="py-5">
            <h3 className="text-lg font-semibold">{item.question}</h3>
            <p className="mt-2 leading-7 text-[var(--altura-ink-muted)]">{item.answer}</p>
          </div>
        ))}
      </div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: items.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: { "@type": "Answer", text: item.answer },
          })),
        }}
      />
    </section>
  );
}
