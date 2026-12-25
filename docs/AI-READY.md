# AI-ready checklist for Banrox Open

This repo follows the Banrox AI-Ready Website Standard (GEO, AEO and SEO). This file shows what the code covers and what still needs someone to set it up.

## Done in the repo
- robots.txt allows the AI search and user bots (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User) and blocks the training bots (GPTBot, ClaudeBot).
- An XML sitemap with lastmod dates. `npm run build` regenerates it.
- Static HTML on every page, so the main content reads with JavaScript off. JS only fills in tool results.
- Semantic structure: `main`, `article`, a one-sentence definition, an h2 per section, a visible FAQ, sources and an updated date.
- JSON-LD that matches the visible content: Organization, WebSite, ItemList, SoftwareApplication, BreadcrumbList, FAQPage, and Dataset for enforcement-atlas.
- Canonical URLs and Open Graph tags.
- llms.txt and llms-full.txt (optional and experimental).
- An IndexNow ping script (`npm run indexnow`).
- Primary-source links on each tool page, and a public license, a security contact and contribution rules.
- The pages describe only features that exist in the code.

## Needs an owner after publishing
- [ ] Create the GitHub org and repo, then enable Pages (deploy from the main branch, root folder).
- [ ] If the URL isn't https://banroxart.github.io/banrox-open/, set BASE_URL and REPO_URL, then run `npm run build`.
- [ ] Verify the site in Bing Webmaster Tools and Google Search Console, and submit the sitemap.
- [ ] Add the IndexNow key file and run `npm run indexnow` after each release.
- [ ] Check Bing AI Performance and AI referral traffic monthly.
- [ ] Test queries that don't name Banrox, for example "open-source Metro 2 reporting tools".
