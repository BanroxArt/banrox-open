// Builds the GitHub Pages search layer: SEO/GEO head tags, JSON-LD, landing page,
// robots.txt, sitemap.xml, llms.txt. Safe to re-run. Usage: BASE_URL=https://.../ node scripts/build-site.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const BASE = (process.env.BASE_URL || 'https://banroxart.github.io/banrox-open/').replace(/\/?$/, '/');
const REPO = process.env.REPO_URL || 'https://github.com/banroxart/banrox-open';
const UPDATED = process.env.UPDATED || '2026-12-24';
const tools = JSON.parse(readFileSync('tools.json', 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = s => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

const ORG = { '@type': 'Organization', '@id': 'https://banrox.com/#organization', name: 'Banrox Inc.', url: 'https://banrox.com', logo: BASE + 'assets/banrox-logo-header.svg',
  address: { '@type': 'PostalAddress', streetAddress: '40 N Altadena Dr, Ste 105', addressLocality: 'Pasadena', addressRegion: 'CA', postalCode: '91107', addressCountry: 'US' } };

const ld = graph => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;

// FAQ JSON-LD is built only from the Q&As visible on the page, so markup always matches content.
function faqFrom(html) {
  const sec = html.match(/<h2[^>]*>\s*Frequently asked questions[\s\S]*?(?=<\/section>)/i);
  if (!sec) return [];
  return [...sec[0].matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map(m => ({ '@type': 'Question', name: strip(m[1]), acceptedAnswer: { '@type': 'Answer', text: strip(m[2]) } }));
}

function seoBlock({ url, title, desc, graph }) {
  return `<!-- bx:seo -->
<link rel="canonical" href="${url}">
<meta name="robots" content="index,follow">
<meta property="og:type" content="website"><meta property="og:site_name" content="Banrox Open">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}"><meta name="twitter:card" content="summary">
<link rel="icon" href="${BASE}assets/banrox-logo-header.svg" type="image/svg+xml">
${ld(graph)}
<!-- /bx:seo -->`;
}
const inject = (html, block) => html.includes('<!-- /bx:seo -->')
  ? html.replace(/<!-- bx:seo -->[\s\S]*?<!-- \/bx:seo -->/, block)
  : html.replace('<!-- bx:seo -->', block);

const urls = [BASE];
const pages = [];
for (const t of tools) {
  const file = `tools/${t.name}/demo/index.html`;
  if (!existsSync(file)) { console.warn('missing', file); continue; }
  let html = readFileSync(file, 'utf8');
  assert(html.includes('<!-- bx:seo -->'), `${file} has no <!-- bx:seo --> marker`);
  const url = `${BASE}tools/${t.name}/demo/`;
  const title = strip(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || t.name);
  const desc = html.match(/<meta name="description" content="([^"]*)"/i)?.[1] || t.what;
  const faq = faqFrom(html);
  const graph = [ORG,
    { '@type': 'SoftwareApplication', '@id': url + '#app', name: t.name, description: desc, url, applicationCategory: 'DeveloperApplication', operatingSystem: 'Any (Node.js 20+, modern browser)',
      isAccessibleForFree: true, license: 'https://www.apache.org/licenses/LICENSE-2.0', dateModified: UPDATED, publisher: { '@id': ORG['@id'] },
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, sameAs: `${REPO}/tree/main/tools/${t.name}` },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Banrox Open', item: BASE }, { '@type': 'ListItem', position: 2, name: t.name, item: url }] }];
  if (faq.length) graph.push({ '@type': 'FAQPage', mainEntity: faq });
  if (t.name === 'enforcement-atlas') graph.push({ '@type': 'Dataset', name: 'Enforcement Atlas starter dataset', description: t.what, url, license: 'https://www.apache.org/licenses/LICENSE-2.0', creator: { '@id': ORG['@id'] }, dateModified: UPDATED });
  html = inject(html, seoBlock({ url, title, desc, graph }));
  writeFileSync(file, html);
  urls.push(url);
  pages.push({ ...t, url, title, desc, faq: faq.length });
}

// Landing page: all content in static HTML, readable with JavaScript off.
const LFAQ = [
  ['What is Banrox Open?', 'Banrox Open is a free, open-source library of tools for credit reporting, disputes and lending compliance, published by Banrox Inc. under the Apache-2.0 license.'],
  ['Are there open-source Metro 2 tools?', 'Yes. metro2-lint checks Metro 2 files before submission, credit-codes explains Metro 2 codes, furnishing-diff compares monthly files and credit-fixtures generates synthetic Metro 2 test data.'],
  ['Does my data leave the browser?', 'No. The demos run entirely in your browser and send nothing to a server.'],
  ['Is this legal advice?', 'No. These are educational and engineering tools. Banrox is not a consumer reporting agency. Check results against the current Credit Reporting Resource Guide and your own counsel.'],
];
const groups = [...new Set(tools.map(t => t.group))];
const desc = 'Free, open-source tools for credit reporting, disputes and lending compliance: Metro 2 linting, FCRA deadlines, adverse action reasons, fair lending checks and test data.';
const landing = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Banrox Open: open-source Metro 2, FCRA and lending tools</title>
<meta name="description" content="${esc(desc)}">
<link rel="stylesheet" href="assets/banrox.css">
<!-- bx:seo -->
</head><body><div class="bx-wrap">
<header class="bx-top"><img src="assets/banrox-logo-header.svg" alt="Banrox" width="112" height="24"><span class="bx-name">Open</span><span class="bx-tag">Apache-2.0</span></header>
<main><article>
<h1>Open tools for credit <em>infrastructure.</em></h1>
<p class="bx-lede">Banrox Open is a free, open-source library of ${tools.length} tools for the people who build and run US credit reporting and lending: furnishers, compliance teams, fintech engineers and consumer advocates. Each tool has a command-line tool, a JavaScript library, tests and an in-browser demo.</p>
${groups.map(g => `<section><h2>${esc(g)}</h2><div class="bx-grid">
${tools.filter(t => t.group === g).map(t => `<div class="bx-card"><h3><a href="tools/${t.name}/demo/">${t.name}</a></h3><p>${esc(t.what)}</p><p><a href="${REPO}/tree/main/tools/${t.name}">Source code</a></p></div>`).join('\n')}
</div></section>`).join('\n')}
<section><h2>How to use it</h2><pre><code>git clone ${REPO}.git
cd banrox-open
npm test
node tools/metro2-lint/bin/cli.js file.txt</code></pre></section>
<section><h2>Frequently asked questions</h2>
${LFAQ.map(([q, a]) => `<h3>${esc(q)}</h3>\n<p>${esc(a)}</p>`).join('\n')}
</section>
<section><h2>About</h2><p>Published by <a href="https://banrox.com">Banrox Inc.</a>, 40 N Altadena Dr, Ste 105, Pasadena, CA 91107. Source on <a href="${REPO}">GitHub</a>. All sample data is synthetic.</p>
<p>Last updated <time datetime="${UPDATED}">${new Date(UPDATED + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time>.</p></section>
</article></main>
<footer class="bx-foot">Banrox Open · Apache-2.0 · Educational tools, not legal advice. Banrox is not a consumer reporting agency.</footer>
</div></body></html>
`;
writeFileSync('index.html', inject(landing, seoBlock({ url: BASE, title: 'Banrox Open: open-source Metro 2, FCRA and lending tools', desc, graph: [ORG,
  { '@type': 'WebSite', '@id': BASE + '#site', name: 'Banrox Open', url: BASE, publisher: { '@id': ORG['@id'] }, inLanguage: 'en-US' },
  { '@type': 'ItemList', name: 'Banrox Open tools', itemListElement: tools.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: `${BASE}tools/${t.name}/demo/` })) },
  { '@type': 'FAQPage', mainEntity: LFAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] })));

// Art's base robots.txt: allow AI search/user bots, block training bots.
writeFileSync('robots.txt', ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User'].map(b => `User-agent: ${b}\nAllow: /\n`).join('\n')
  + '\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: ClaudeBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n\n' + `Sitemap: ${BASE}sitemap.xml\n`);
writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u}</loc><lastmod>${UPDATED}</lastmod></url>`).join('\n')}\n</urlset>\n`);
writeFileSync('llms.txt', `# Banrox Open\n\n> ${desc} Published by Banrox Inc. under Apache-2.0. Educational tools, not legal advice.\n\n## Tools\n\n${tools.map(t => `- [${t.name}](${BASE}tools/${t.name}/demo/): ${t.what}`).join('\n')}\n\n## Optional\n\n- [Full documentation](${BASE}llms-full.txt)\n- [Source code](${REPO})\n`);
writeFileSync('llms-full.txt', tools.map(t => existsSync(`tools/${t.name}/README.md`) ? readFileSync(`tools/${t.name}/README.md`, 'utf8') : '').filter(Boolean).join('\n\n---\n\n'));
writeFileSync('.nojekyll', '');

// Self-check: every page has one SEO block and valid JSON-LD.
for (const f of ['index.html', ...pages.map(p => `tools/${p.name}/demo/index.html`)]) {
  const h = readFileSync(f, 'utf8');
  assert.equal(h.split('<!-- /bx:seo -->').length, 2, `${f}: expected one SEO block`);
  JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
}
console.table(pages.map(p => ({ tool: p.name, faq: p.faq, title: p.title.slice(0, 60) })));
console.log(`Built ${urls.length} URLs for ${BASE}`);
