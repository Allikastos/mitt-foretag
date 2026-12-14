import assert from "node:assert/strict";
import test from "node:test";
import {
  industryPages,
  marketingArticles,
} from "../../lib/marketing-seo.ts";

test("industry landing pages cover the three approved branches", () => {
  assert.deepEqual(
    industryPages.map((page) => page.slug),
    [
      "hemsida-for-malare",
      "hemsida-for-konsultbolag",
      "hemsida-for-salong",
    ],
  );

  for (const page of industryPages) {
    assert.equal(page.priorities.length, 3);
    assert.ok(page.sections.length >= 5);
    assert.ok(page.faqs.length >= 3);
    assert.match(page.package.href, /^\/tjanster\/(start|foretag)$/);
    assert.ok(page.seoTitle.toLowerCase().includes("hemsida"));
  }
});

test("article library contains four distinct high-intent website guides", () => {
  assert.equal(marketingArticles.length, 4);
  assert.equal(new Set(marketingArticles.map((article) => article.slug)).size, 4);

  for (const article of marketingArticles) {
    assert.ok(article.title.length > 20);
    assert.ok(article.description.length > 80);
    assert.ok(article.sections.length >= 4);
    assert.ok(article.conclusion.length > 100);
    assert.ok(!JSON.stringify(article).toLowerCase().includes("billig hemsida"));
  }
});

test("robots.txt blocks crawling only on Vercel Preview builds", async () => {
  const { buildRobots } = await import("../../lib/robots-policy.ts");
  const production = buildRobots("production", "https://alturanova.se", "alturanova.se");
  const local = buildRobots(undefined, "https://alturanova.se", "alturanova.se");
  const preview = buildRobots("preview", "https://alturanova.se", "alturanova.se");

  for (const robots of [production, local]) {
    assert.equal(robots.sitemap, "https://alturanova.se/sitemap.xml");
    assert.deepEqual(robots.rules, [
      { userAgent: "*", allow: "/", disallow: ["/admin", "/admin/*", "/api/*", "/hub$", "/hub/"] },
    ]);
  }

  assert.deepEqual(preview.rules, [{ userAgent: "*", disallow: "/" }]);
  assert.equal(preview.sitemap, undefined);
});

// RFC 9309 matching: the longest matching rule wins and allow wins a tie.
function robotsAllows(rules: { allow?: string | string[]; disallow?: string | string[] }, path: string) {
  const toRegExp = (pattern: string) =>
    new RegExp(`^${pattern.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\?\$$/, "$")}`);
  const list = (value?: string | string[]) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
  const matches = [
    ...list(rules.allow).map((pattern) => ({ pattern, allow: true })),
    ...list(rules.disallow).map((pattern) => ({ pattern, allow: false })),
  ].filter(({ pattern }) => toRegExp(pattern).test(path));
  if (matches.length === 0) return true;
  matches.sort((a, b) => b.pattern.length - a.pattern.length || Number(b.allow) - Number(a.allow));
  return matches[0].allow;
}

test("production robots.txt lets Googlebot and OAI-SearchBot fetch the landing pages", async () => {
  const { buildRobots } = await import("../../lib/robots-policy.ts");
  const production = buildRobots("production", "https://alturanova.se", "alturanova.se");
  const preview = buildRobots("preview", "https://alturanova.se", "alturanova.se");
  const groups = Array.isArray(production.rules) ? production.rules : [production.rules];

  for (const agent of ["Googlebot", "OAI-SearchBot"]) {
    // Neither crawler has its own group, so both follow the * group.
    const group = groups.find((rule) => rule.userAgent === agent) ?? groups.find((rule) => rule.userAgent === "*");
    assert.ok(group, agent);
    for (const path of ["/", "/hubben", "/hubben/exempel", "/tjanster/redovisning", "/blogg", "/om", "/kontakt"]) {
      assert.equal(robotsAllows(group, path), true, `${agent} ${path}`);
    }
    for (const path of ["/hub", "/hub/bokforing", "/api/contact", "/admin"]) {
      assert.equal(robotsAllows(group, path), false, `${agent} ${path}`);
    }
  }

  const previewGroups = Array.isArray(preview.rules) ? preview.rules : [preview.rules];
  assert.equal(robotsAllows(previewGroups[0], "/hubben"), false);
  assert.equal(robotsAllows(previewGroups[0], "/hubben/exempel"), false);
});

test("the seven website-era database articles are archived by exact slug", async () => {
  const { getArchivedWebsiteArticleSlugs, isArchivedWebsiteArticle, isEconomyGuide } = await import("./economy-guides.ts");
  const archived = [
    "seo-for-smaforetag",
    "hemsidan-ger-inga-kunder",
    "bygga-hemsida-sjalv-eller-anlita",
    "hemsida-for-hantverkare",
    "bra-startsida-foretag",
    "hemsida-till-fast-pris",
    "hemsida-for-smaforetag",
  ];
  assert.deepEqual([...getArchivedWebsiteArticleSlugs()].sort(), [...archived].sort());

  for (const slug of archived) {
    assert.equal(isArchivedWebsiteArticle(slug), true, slug);
    // Not an economy guide, so it stays out of /blogg and the sitemap.
    assert.equal(isEconomyGuide(slug), false, slug);
  }

  for (const slug of [
    "bankavstamning",
    "kontantmetoden-och-faktureringsmetoden",
    "bokfora-sjalv-eller-anlita-redovisningskonsult-vad-lonar-sig",
    "hemsida-for-smaforetag-2026",
    "seo-for-smaforetag/",
    "SEO-for-smaforetag",
    "hemsida",
    "",
  ]) {
    assert.equal(isArchivedWebsiteArticle(slug), false, slug);
  }
});

test("archived articles stay crawlable in production so crawlers can read noindex", async () => {
  const { buildRobots } = await import("../../lib/robots-policy.ts");
  const production = buildRobots("production", "https://alturanova.se", "alturanova.se");
  const groups = Array.isArray(production.rules) ? production.rules : [production.rules];
  const { getArchivedWebsiteArticleSlugs } = await import("./economy-guides.ts");
  for (const agent of ["Googlebot", "OAI-SearchBot"]) {
    const group = groups.find((rule) => rule.userAgent === agent) ?? groups.find((rule) => rule.userAgent === "*");
    assert.ok(group, agent);
    for (const slug of getArchivedWebsiteArticleSlugs()) {
      assert.equal(robotsAllows(group, `/blogg/${slug}`), true, `${agent} ${slug}`);
    }
  }
});

test("the public site has no contact endpoint that forwards visitor data", async () => {
  const { existsSync } = await import("node:fs");
  // Visitors reach Altura Nova by e-mail or phone only. A form endpoint here
  // would need the privacy policy to name its e-mail provider again.
  for (const path of ["app/api/contact/route.ts", "components/contact-form.tsx"]) {
    assert.equal(existsSync(new URL(`../../${path}`, import.meta.url)), false, path);
  }
});
