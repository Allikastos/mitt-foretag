import Link from "next/link";
import { SectionContainer } from "@/components/section-container";
import { createMetadata } from "@/lib/metadata";
import { isEconomyGuide, restoredEconomyGuides } from "@/src/lib/economy-guides";
import { getPublishedMarketingPosts } from "@/src/lib/marketing-supabase-server";

const description = "Praktiska ekonomiguider om bokföring, underlag och avstämning för företag.";

export const metadata = createMetadata("Ekonomiguider om bokföring och redovisning", description, { pathname: "/blogg" });
export const dynamic = "force-dynamic";

export default async function BlogPage() {
  const published = (await getPublishedMarketingPosts()).filter((post) => isEconomyGuide(post.slug));
  const publishedSlugs = new Set(published.map((post) => post.slug));
  const articles = [...published, ...restoredEconomyGuides.filter((post) => !publishedSlugs.has(post.slug))];

  return (
    <SectionContainer className="space-y-8 py-12 sm:py-16">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Ekonomiguider</h1>
        <p className="mt-5 text-lg leading-8 text-[var(--altura-ink-muted)]">{description}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {articles.map((article) => (
          <article key={article.slug} className="flex flex-col rounded-2xl border border-[#dcdce7] bg-white p-6">
            <h2 className="text-2xl font-semibold tracking-tight">
              <Link className="altura-menu-link text-[var(--altura-indigo)] underline-offset-4 hover:underline" href={`/blogg/${article.slug}`}>{article.title}</Link>
            </h2>
            <p className="mt-3 leading-7 text-[var(--altura-ink-muted)]">{article.excerpt ?? article.seo_description}</p>
          </article>
        ))}
      </div>
      <div className="flex flex-wrap gap-5">
        <Link href="/tjanster/redovisning" className="font-semibold text-[var(--altura-indigo)] underline underline-offset-4">Läs om Altura Novas redovisning</Link>
        <Link href="/hubben" className="font-semibold text-[var(--altura-indigo)] underline underline-offset-4">Se Hubben</Link>
      </div>
    </SectionContainer>
  );
}
