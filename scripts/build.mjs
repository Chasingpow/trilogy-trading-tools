/**
 * Build script for the Trilogy Trading Tools site.
 *
 * 1. Bundles src/home.ts (homepage) and src/main.ts (every other page) with esbuild.
 * 2. Fills src/home.html and src/template.html with the shared nav, footer, shell styles and script.
 * 3. Emits:
 *      index.html (from src/home.html), pricing/, about/, blog/, changelog/, vs/, ai-chat/ (from src/template.html)
 *      sitemap.xml, robots.txt, llms.txt — crawler files
 *
 * Run with: npm run build   (typecheck runs first via prebuild)
 */
import { buildSync } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import sanitizeHtml from 'sanitize-html';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p));

// 1. bundle the TypeScript entry points
const bundle = (entry) => buildSync({
  entryPoints: [resolve(root, entry)],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  charset: 'utf8',
  write: false,
}).outputFiles[0].text;

// 2. fill the templates
// NOTE: every replacement uses a function so the inserted text is taken
// literally — with a plain string, sequences like `$$` are replace() escapes
// and would silently corrupt the bundled code.
const fill = (haystack, token, value) => {
  if (!haystack.includes(token)) throw new Error(`missing ${token}`);
  return haystack.replace(token, () => value);
};
const text = (p) => read(p).toString('utf8');
const shell = text('src/shell.css');
const chromeAround = (html, entry) => fill(fill(fill(html,
  '__NAV__\n', text('src/partials/nav.html')),
  '__FOOTER__', text('src/partials/footer.html').trim()),
  '__SCRIPT__', `<script>\n${bundle(entry)}</script>`);
const template = chromeAround(fill(text('src/template.html'), '__SHELL__', shell), 'src/main.ts');

// 3. emit the pages
const SITE = 'https://trilogytradingtools.com';
const OG_IMAGE = `${SITE}/og-image.png`;

const plans = [
  { name: '3T Pro Scanner', price: 175, unit: 'MON', desc: 'Real-time gapper scanner for small, mid and large caps: live gap %, volume and float, dual charts and audio alerts, premarket through power hour.' },
  { name: 'Halal 3T Scanner', price: 200, unit: 'MON', desc: 'The 3T scanning engine on a Sharia-compliant, AAOIFI-screened universe.' },
  { name: 'Trilogy Journal', price: 100, unit: 'MON', desc: 'Trading journal with fast trade logging, live win rate, profit factor and average R, and the 3D Edge Surface.' },
  { name: 'Wealth Builder', price: 200, unit: 'ANN', desc: 'Budgeting app built around the Trilogy Split, with a bill calendar, card interest tracker and savings goals.' },
  { name: 'Dividend Calendar', price: 100, unit: 'ANN', desc: 'Dividend income calendar for US and Canadian ETFs: weekly, monthly and quarterly payers, DRIP, account-placement tax checks for Canadians, and a total return check.' },
];

const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`;
const org = {
  '@context': 'https://schema.org', '@type': 'Organization',
  name: 'Trilogy Trading Tools', url: `${SITE}/`, logo: `${SITE}/logo.png`,
  email: 'info@trilogytradingtools.com',
  founder: [{ '@type': 'Person', name: 'Keith Harasymiw', jobTitle: 'Co-Founder, Product & Operations', image: `${SITE}/img/founder-keith.webp`, url: `${SITE}/about/#keith`, sameAs: ['https://www.linkedin.com/in/keith-harasymiw-2a2323237/'] },
    { '@type': 'Person', name: 'Leo Suen', jobTitle: 'Co-Founder, Research & Operations', image: `${SITE}/img/founder-leo.webp`, url: `${SITE}/about/#leo`, sameAs: ['https://www.linkedin.com/in/leo-suen-4073b5214/'] }],
  // TODO(owner): add sameAs: [founder / company LinkedIn and X URLs] once they are public.
};
const products = plans.map(p => ({
  '@context': 'https://schema.org', '@type': 'SoftwareApplication',
  name: p.name, applicationCategory: 'FinanceApplication', operatingSystem: 'Web browser',
  description: p.desc, url: `${SITE}/pricing/`,
  publisher: { '@type': 'Organization', name: 'Trilogy Trading Tools' },
  offers: {
    '@type': 'Offer', price: String(p.price), priceCurrency: 'CAD', url: `${SITE}/pricing/`,
    priceSpecification: { '@type': 'UnitPriceSpecification', price: String(p.price), priceCurrency: 'CAD', unitCode: p.unit },
  },
}));

/** FAQ schema built from the FAQ markup itself, so the two never drift apart. */
function faqLd(html) {
  const items = [...html.matchAll(/<details><summary>(.*?)<\/summary><p>(.*?)<\/p><\/details>/g)];
  if (!items.length) return '';
  const strip = (t) => t.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
  return jsonLd({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: items.map(([, q, a]) => ({ '@type': 'Question', name: strip(q), acceptedAnswer: { '@type': 'Answer', text: strip(a) } })),
  });
}

const RTL = new Set(['ar', 'he', 'fa', 'ur']);
const esc = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
function head({ title, description, path, ld, image = OG_IMAGE, type = 'website', lang = 'en' }) {
  const url = `${SITE}${path}`;
  return `<!doctype html>
<html lang="${esc(lang)}"${RTL.has(lang.slice(0, 2)) ? ' dir="rtl"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#04050b">
<meta property="og:site_name" content="Trilogy Trading Tools">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:type" content="${type}">
<meta property="og:image" content="${image}">
${image === OG_IMAGE ? '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n' : ''}<meta property="og:image:alt" content="Trilogy Trading Tools: stock scanner, trading journal and budgeting app">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${image}">
${ld}
</head>
<body style="margin:0">
`;
}
// Cloudflare Web Analytics (cookieless, no personal data) - added to every generated page.
const CF_ANALYTICS = `<!-- Cloudflare Web Analytics --><script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "42acee57eb1547b784f457211f5d2528"}'></script><!-- End Cloudflare Web Analytics -->`;
const tail = `\n${CF_ANALYTICS}\n</body>\n</html>\n`;

/** Everything between <!-- PAGE:name --> and <!-- /PAGE:name --> in the template. */
function block(html, name) {
  const open = `<!-- PAGE:${name} -->`, close = `<!-- /PAGE:${name} -->`;
  const a = html.indexOf(open), b = html.indexOf(close);
  if (a < 0 || b < 0) throw new Error(`missing PAGE:${name} markers`);
  return html.slice(a + open.length, b);
}

/**
 * A standalone sub-page: same chrome (styles, nav, footer, dialogs, script),
 * with the main content swapped for one PAGE block. The block's first h2 becomes
 * the page's h1, and any #anchor that no longer exists on the page points home.
 */
function subpage(html, name) {
  const navEnd = html.indexOf('<div class="progress"');
  const footStart = html.indexOf('<footer>');
  let content = block(html, name).replace(/<h2>([\s\S]*?)<\/h2>/, '<h1>$1</h1>');
  let page = html.slice(0, navEnd) + content + html.slice(footStart);
  const ids = new Set([...page.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  page = page.replace(/href="#([^"]+)"/g, (m, id) => (ids.has(id) ? m : `href="/#${id}"`));
  return page;
}


/** Same chrome as the sub-pages (styles, nav, footer, dialogs, script) around arbitrary content. */
function withContent(html, content) {
  const navEnd = html.indexOf('<div class="progress"');
  const footStart = html.indexOf('<footer>');
  let page = html.slice(0, navEnd) + content + html.slice(footStart);
  const ids = new Set([...page.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  return page.replace(/href="#([^"]+)"/g, (m, id) => (ids.has(id) ? m : `href="/#${id}"`));
}

// ---------- blog (articles from HeyCatch, fetched into blog-data.json by scripts/fetch-blog.mjs) ----------
const blogFile = resolve(root, 'blog-data.json');
const articles = existsSync(blogFile)
  ? (JSON.parse(readFileSync(blogFile, 'utf8')).articles || []).filter(a => a && a.slug && a.title)
  : [];

const SAFE_SLUG = /^[a-z0-9][a-z0-9-]*$/i;
const escText = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmtDate = (d) => {
  const t = Date.parse(d);
  return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
};
const metaLine = (a) => [fmtDate(a.published_at || a.published), a.read_time ? `${a.read_time} min read` : ''].filter(Boolean).join(' · ');
const safeUrl = (u) => (/^https:\/\//i.test(u || '') ? u : '');

/** Sanitise article HTML: allow-list tags, keep heading ids, no <h1> (the title is the page's only h1). */
function cleanArticle(html) {
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h2', 'h3', 'h4', 'figure', 'figcaption']),
    allowedAttributes: {
      a: ['href', 'title', 'rel', 'target'], img: ['src', 'alt', 'width', 'height', 'loading'],
      h2: ['id'], h3: ['id'], h4: ['id'], th: ['colspan', 'rowspan', 'scope'], td: ['colspan', 'rowspan'],
    },
    allowedSchemes: ['https', 'mailto'],
    exclusiveFilter: (frame) => frame.tag === 'img' && !frame.attribs.src,
    transformTags: {
      h1: 'h2',
      a: (tag, attribs) => {
        const external = /^https?:\/\//i.test(attribs.href || '') && !attribs.href.includes('trilogytradingtools.com');
        return { tagName: 'a', attribs: external ? { ...attribs, rel: 'noopener', target: '_blank' } : attribs };
      },
      img: (tag, attribs) => ({ tagName: 'img', attribs: { ...attribs, loading: 'lazy' } }),
    },
  });
}

/** Table of contents: one link per <h2 id>, skipping id="faq"; after the Key takeaways list, else on top. */
function withToc(html) {
  const heads = [...html.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)]
    .filter(([, id]) => id.toLowerCase() !== 'faq')
    .filter(([, , text]) => !/key takeaways/i.test(text.replace(/<[^>]+>/g, '')));
  if (!heads.length) return html;
  const toc = `<nav class="toc" aria-label="Table of contents"><h2>Table of contents</h2><ol>${
    heads.map(([, id, text]) => `<li><a href="#${id}">${text.replace(/<[^>]+>/g, '')}</a></li>`).join('')}</ol></nav>`;
  const kt = html.match(/<h[2-4][^>]*>\s*Key takeaways\s*<\/h[2-4]>\s*<(ul|ol)>[\s\S]*?<\/\1>/i);
  if (kt) { const end = kt.index + kt[0].length; return html.slice(0, end) + toc + html.slice(end); }
  return toc + html;
}

/** The article's own JSON-LD, made safe to sit inside a <script> tag. */
function articleLd(a) {
  if (!a.jsonLd) return '';
  let obj = a.jsonLd;
  if (typeof obj === 'string') { try { obj = JSON.parse(obj); } catch { return ''; } }
  const list = Array.isArray(obj) ? obj : [obj];
  return list.map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
}

function blogIndex(site) {
  const items = articles.map(a =>
    `<li><a href="/blog/${a.slug}"><b>${escText(a.title)}</b><span>${escText(metaLine(a))}</span></a></li>`).join('\n');
  return withContent(site, `<main class="blog-wrap">
  <span class="post-meta">Trilogy Trading Tools</span>
  <h1>The Trilogy <span class="serif-i grad-text">blog</span></h1>
  ${articles.length ? `<ul class="post-list">\n${items}\n</ul>` : '<p class="post-empty">No articles yet. Check back soon.</p>'}
</main>
`);
}

function blogPost(site, a) {
  const lang = a.language || 'en';
  const img = safeUrl(a.image);
  const body = withToc(cleanArticle(a.content_html));
  return withContent(site, `<main class="blog-wrap">
  <span class="post-meta">${escText(metaLine(a))}</span>
  <article lang="${esc(lang)}"${RTL.has(lang.slice(0, 2)) ? ' dir="rtl"' : ''}>
    <h1>${escText(a.title)}</h1>
    ${img ? `<img class="post-hero" src="${esc(img)}" alt="">` : ''}
    <div class="prose">${body}</div>
  </article>
  <p><a href="/blog/">← All articles</a></p>
</main>
`);
}


// ---------- changelog (src/changelog.json -> /changelog/ + latest 3 on the homepage) ----------
const changelog = (JSON.parse(read('src/changelog.json').toString('utf8')).entries || [])
  .filter(e => e && e.date && e.title)
  .sort((a, b) => String(b.date).localeCompare(String(a.date)));
const clDate = (d) => { const t = Date.parse(d + 'T12:00:00Z'); return Number.isNaN(t) ? d : new Date(t).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }); };
function changelogLatest() {
  if (!changelog.length) return '';
  const items = changelog.slice(0, 3).map(e =>
    `<li><time datetime="${esc(e.date)}">${escText(clDate(e.date))}</time><span><b>${escText(e.product)}:</b> ${escText(e.title)}</span></li>`).join('\n        ');
  return `<ol>
        ${items}
      </ol>`;
}
function changelogPage(site) {
  const items = changelog.map(e => `<li><time datetime="${esc(e.date)}">${escText(clDate(e.date))}</time><div>
      <span class="prod">${escText(e.product)}</span>
      <h2>${escText(e.title)}</h2>
      ${e.detail ? `<p>${escText(e.detail)}</p>` : ''}
      ${e.note ? `<p class="note">${escText(e.note)}</p>` : ''}
    </div></li>`).join('\n    ');
  return withContent(site, `<main class="blog-wrap">
  <span class="post-meta">What we shipped, newest first</span>
  <h1>Changelog</h1>
  <ol class="log">
    ${items}
  </ol>
</main>
`);
}


// ---------- trust data (src/proof.json): launch-list count + third-party proof; nothing renders when empty ----------
const proofData = JSON.parse(read('src/proof.json').toString('utf8'));
const waitlistN = Number(proofData.waitlistCount) > 0 ? Number(proofData.waitlistCount).toLocaleString('en-US') : '';
const proofItems = (proofData.proof || []).filter(p => p && p.label && p.source && /^https:\/\//.test(p.url || ''));
function fillTrust(html) {
  const ym = (d) => { const t = Date.parse(d + '-15T12:00:00Z'); return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }); };
  const proofHtml = proofItems.length ? `<section class="section section-tight" id="proof" aria-label="What others say about Trilogy">
  <div class="wrap">
    <div class="proof">
      ${proofItems.map(p => `<a href="${esc(p.url)}" rel="noopener" target="_blank">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : ''}<span><b>${escText(p.label)}</b><br><span>${escText(p.source)}${p.date ? ' · ' + escText(ym(p.date)) : ''}</span></span></a>`).join('\n      ')}
    </div>
  </div>
</section>` : '';
  const stats = (proofData.stats || []).filter(x => x && x.value && x.label).slice(0, 3);
  const statsHtml = stats.length ? `<div class="stats-strip" aria-label="Trilogy by the numbers">
  ${stats.map(x => `<div><b>${escText(x.value)}</b><span>${escText(x.label)}${x.asOf ? ' · ' + escText(ym(x.asOf)) : ''}</span></div>`).join('\n  ')}
</div>
` : '';
  html = html.replace('<!-- STATS-STRIP (filled by the build from src/proof.json "stats" when set) -->\n', statsHtml);
  return html
    .replace('      <!-- WAITLIST-COUNT (filled by the build from src/proof.json when waitlistCount is set) -->', waitlistN ? `      <p class="wl-count">${waitlistN} traders on the launch list</p>` : '')
    .replace('    <!-- TESTERS-COUNT -->\n', waitlistN ? `    <p class="count-line">${waitlistN} traders are on the launch list.</p>\n` : '')
    .replace('<!-- PROOF-BLOCK (filled by the build from src/proof.json when proof entries exist) -->\n', proofHtml ? proofHtml + '\n' : '');
}

const homeDesc = 'Trilogy Trading Tools - rent the 3T Pro Scanner, Halal 3T Scanner, Trilogy Journal, Wealth Builder, and Dividend Calendar. Find the move, prove your edge, keep what the market gives you.';
const showBlog = (html) => (articles.length >= 3 ? html.replace(/ data-blog-link hidden>/g, ' data-blog-link>') : html);
const site = showBlog(template);

// Homepage: src/home.html. FAQ and legal dialogs come from template.html so they are only ever written once.
const faqItems = [...template.matchAll(/<details><summary>.*?<\/summary><p>.*?<\/p><\/details>/g)].map(m => m[0]);
if (!faqItems.length) throw new Error('no FAQ items found in template.html');
const dialogs = template.slice(template.indexOf('<dialog class="legal"'), template.lastIndexOf('</dialog>') + '</dialog>'.length);
const CHECKOUT = 'https://trilogy-trading-journal-production.up.railway.app/api/checkout';
const homeText = text('src/home.html').replace('<style>\n', () => `<style>\n${shell}\n`);   // first <style> on the page
const comment = /<!--\n {2}Homepage \(new look[\s\S]*?-->\n/;
const home = showBlog(fillTrust([
  ['__FAQ__', faqItems.map(f => '  ' + f).join('\n')],
  ['__SHIPPED__', changelogLatest()],
  ['__DIALOGS__', dialogs],
  ['__CHECKOUT_FULL__', `${CHECKOUT}?product=full-trilogy&amp;interval=month`],
].reduce((html, [token, value]) => fill(html, token, value), chromeAround(homeText.replace(comment, ''), 'src/home.ts'))));
const pages = [
  {
    file: 'index.html', path: '/', body: home,
    title: 'Trilogy - Stock Scanner, Trading Journal & Budget App',
    description: homeDesc,
    ld: [org, ...products].map(jsonLd).join('\n') + '\n' + faqLd(home)
      + '\n<link rel="preload" as="image" href="/media/hero.webp" fetchpriority="high">',
  },
  {
    file: 'pricing/index.html', path: '/pricing/', body: subpage(site, 'pricing'),
    title: 'Trading Tool Pricing in CAD - Trilogy',
    description: 'CAD pricing: 3T Pro Scanner $175/mo, Halal 3T Scanner $200/mo, Journal $100/mo, Wealth Builder $200/yr, Dividend Calendar $100/yr, bundles from $225/mo. Cancel anytime.',
    ld: products.map(jsonLd).join('\n') + '\n' + faqLd(block(site, 'pricing')),
  },
  {
    file: 'about/index.html', path: '/about/', body: subpage(site, 'about'),
    title: 'About Trilogy - Built by Traders',
    description: 'Trilogy Trading Tools started as the scanner, journal and budget we built for our own trading. We rent out the exact tools we run live.',
    ld: jsonLd(org),
  },
];


// blog pages: /blog/ (index) and /blog/<slug> (served by GitHub Pages from blog/<slug>.html)
const goodArticles = articles.filter(a => SAFE_SLUG.test(a.slug));
pages.push({
  file: 'blog/index.html', path: '/blog/', body: blogIndex(site), inSitemap: goodArticles.length > 0,
  title: 'Blog - Trilogy Trading Tools',
  description: 'Articles for active traders from the team behind the 3T Pro Scanner, Trilogy Journal and Wealth Builder.',
  ld: '',
});
for (const a of goodArticles) {
  pages.push({
    file: `blog/${a.slug}.html`, path: `/blog/${a.slug}`, body: blogPost(site, a),
    title: `${a.title} - Trilogy`, description: a.meta_description || a.title,
    image: safeUrl(a.image) || OG_IMAGE, type: 'article', lang: a.language || 'en', ld: articleLd(a),
    lastmod: (a.updated_at || a.published_at || a.published || '').slice(0, 10),
  });
}

// changelog page
mkdirSync(resolve(root, 'changelog'), { recursive: true });
pages.push({ file: 'changelog/index.html', path: '/changelog/', body: changelogPage(site), inSitemap: changelog.length > 0,
  lastmod: changelog[0]?.date, title: 'Changelog - Trilogy Trading Tools',
  description: 'Dated list of what has shipped across the 3T Pro Scanner, Halal 3T Scanner, Trilogy Journal and Wealth Builder.', ld: '' });

// comparison pages (/vs/...), written by hand in src/pages
const vsPages = [
  { slug: 'trade-ideas', title: 'Trilogy vs Trade Ideas - Stock Scanner Comparison',
    description: 'Trilogy vs Trade Ideas: prices, real-time data, scanning, journal and budgeting compared side by side. Prices checked November 2026.' },
  { slug: 'tradetracker', title: 'Trilogy vs TradeTracker - Scanner & Journal Comparison',
    description: 'Trilogy vs TradeTracker for day traders: prices, live board, edge stats, dilution and exit tools compared side by side. Prices checked November 2026.' },
  { slug: 'tradezella', title: 'Trilogy vs TradeZella - Trading Journal Comparison',
    description: 'Trilogy Journal vs TradeZella: prices, stats, replay and the scanner-to-journal loop compared side by side. Prices checked November 2026.' },
];
mkdirSync(resolve(root, 'vs'), { recursive: true });
for (const v of vsPages) {
  const content = read(`src/pages/vs-${v.slug}.html`).toString('utf8');
  pages.push({ file: `vs/${v.slug}.html`, path: `/vs/${v.slug}`, body: withContent(site, content),
    title: v.title, description: v.description, ld: jsonLd(org) + '\n' + faqLd(content) });
}

// Trilogy Ai Chat (/ai-chat/): page in src/pages/ai-chat.html, backend in worker/.
// Paste the deployed worker URL here (https://trilogy-ai-chat.<you>.workers.dev) and rebuild.
// Left empty, the page shows a "launching soon" state.
const AI_CHAT_ENDPOINT = 'https://trilogy-ai-chat.keithharasymiw.workers.dev';
mkdirSync(resolve(root, 'ai-chat'), { recursive: true });
pages.push({
  file: 'ai-chat/index.html', path: '/ai-chat/',
  body: withContent(site, fill(read('src/pages/ai-chat.html').toString('utf8'), '__AI_CHAT_ENDPOINT__', AI_CHAT_ENDPOINT)),
  title: 'Trilogy Ai Chat - Free Trading Q&A',
  description: 'Ask Trilogy Ai Chat about gappers, float, halts, reading the tape, position sizing and budgeting. Free, 20 questions a day. Education only, not investment advice.',
  ld: jsonLd(org),
});

// remove pages for articles that are no longer published
mkdirSync(resolve(root, 'blog'), { recursive: true });
const keep = new Set(pages.map(p => p.file));
for (const f of readdirSync(resolve(root, 'blog'))) {
  if (f.endsWith('.html') && !keep.has(`blog/${f}`)) rmSync(resolve(root, 'blog', f));
}

mkdirSync(resolve(root, 'pricing'), { recursive: true });
mkdirSync(resolve(root, 'about'), { recursive: true });
for (const p of pages) writeFileSync(resolve(root, p.file), head(p) + p.body + tail);

// crawler files
const today = new Date().toISOString().slice(0, 10);
writeFileSync(resolve(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.filter(p => p.inSitemap !== false).map(p => `  <url><loc>${SITE}${p.path}</loc><lastmod>${p.lastmod || today}</lastmod></url>`).join('\n')}
</urlset>
`);
writeFileSync(resolve(root, 'robots.txt'), `# Search engines and AI assistants are welcome.
User-agent: *
Allow: /

User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

Sitemap: ${SITE}/sitemap.xml
`);
writeFileSync(resolve(root, 'llms.txt'), `# Trilogy Trading Tools

> Rentable trading software for active traders: a real-time gapper scanner for small, mid and large caps, a trading journal, a budgeting app and a dividend calendar, priced in CAD. Every single tool starts with a 7-day free trial.

## Tools
${plans.map(p => `- ${p.name}: $${p.price} CAD/${p.unit === 'MON' ? 'mo' : 'yr'}. ${p.desc}`).join('\n')}

## Bundles
- Trader Pack (3T Pro Scanner + Trilogy Journal): $225 CAD/mo
- Halal Trader Pack (Halal 3T Scanner + Trilogy Journal): $275 CAD/mo
- The Full Trilogy (both scanners + Journal + Wealth Builder, free while the bundle is active): $325 CAD/mo
- Pay the year upfront for 10% off any monthly tool or package. Cancel anytime.

## Pages
- [Home](${SITE}/)
- [Pricing](${SITE}/pricing/)
- [About](${SITE}/about/)
- [Trilogy Ai Chat](${SITE}/ai-chat/): free trading-education Q&A, 20 questions a day
- [Trilogy vs Trade Ideas](${SITE}/vs/trade-ideas)
- [Trilogy vs TradeZella](${SITE}/vs/tradezella)
- [Trilogy vs TradeTracker](${SITE}/vs/tradetracker)
- [Changelog](${SITE}/changelog/)
${goodArticles.length ? `- [Blog](${SITE}/blog/)\n` : ''}
Contact: info@trilogytradingtools.com. Nothing here is financial advice.
`);

console.log(`blog: ${goodArticles.length} article(s)`);
for (const f of [...pages.filter(p => !p.file.startsWith('blog/') || p.file === 'blog/index.html').map(p => p.file), 'sitemap.xml', 'robots.txt', 'llms.txt']) {
  console.log(f.padEnd(20), readFileSync(resolve(root, f)).length, 'bytes');
}
