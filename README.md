# Trilogy Trading Tools
Marketing site, deployed by GitHub Pages from `main`: anything on `main` is live.

## Build
`npm run build` type-checks, then regenerates every page, sitemap.xml, robots.txt and llms.txt. Never edit the generated pages.
- `src/home.html` + `src/home.ts`: the homepage (films, scroll push-in, price builder).
- `src/template.html` + `src/main.ts`: styles for the other pages, the Pricing and About sections (`<!-- PAGE:name -->`), the FAQ and the Privacy/Terms dialogs (both also used on the homepage).
- `src/shell.css` and `src/partials/`: the fonts, menu and footer shared by every page.
- `media/` and `fonts/`: films, stills, logo and typefaces.
- Prices live in `src/home.ts`, `src/checkout.ts` and `src/template.html`: change them together.

## Owner TODOs (search the template for `TODO(owner)`)
- Launch-list form: posts to Formspree (https://formspree.io/f/xkjrnvnq, free plan 50/month); emptying data-endpoint falls back to a prefilled email.
- Trust data: set `waitlistCount` and add third-party `proof` entries in `src/proof.json` (nothing renders while empty). Testimonials are live (`#traders`); add more as `.quote` cards with an initials avatar.
- 7-day free trial on every single tool, no refunds after (owner, 2026-12-08; replaced the 7-day refund): shown on the hero, plans, FAQ, Terms and the vs pages; change all together.
- og-image.png and logo.png are rendered from scripts/assets/*.html.

## Blog (HeyCatch)
Articles are written in HeyCatch and published here as static pages, following heycatch.ai/blog-agents.md.
- `.github/workflows/blog.yml` runs every 15 minutes: `scripts/fetch-blog.mjs` pulls published articles into `blog-data.json`, then `npm run build` writes `/blog/` (index) and `/blog/<slug>` pages, adds them to the sitemap, and shows the Blog nav/footer links once there are at least three articles.
- Needs the repository secret `HEYCATCH_API_KEY` (the `hck_lv_…` key from HeyCatch → Settings → Integrations → AI builder). It is never written to a file.
- Article HTML is sanitised (allow-list), the title is the page's only h1, a table of contents follows the Key takeaways list, and each article's own JSON-LD is included.
- Errors never break the site: a bad key (401/403) or API failure leaves the last good articles in place; 429 is retried once after Retry-After.

## Changelog
Edit `src/changelog.json` (newest first: date, product, title, detail, optional founder `note`). `npm run build` writes `/changelog/`, shows the three newest on the homepage under "Recently shipped", and adds the page to the sitemap and llms.txt.
