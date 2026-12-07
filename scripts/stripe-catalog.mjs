/**
 * Creates the Trilogy Trading Tools product catalog in Stripe:
 * every product, its CAD prices (monthly and/or year-upfront), and a
 * hosted Payment Link per price.
 *
 * Run:  node scripts/stripe-catalog.mjs
 * Key:  read from .secrets/stripe-trilogy.env (STRIPE_SECRET_KEY=...),
 *       never printed. Works identically on test and live keys.
 * Out:  .secrets/stripe-catalog.<mode>.json  (ids + payment link URLs)
 *
 * Safe to rerun: products are matched by their metadata.site_id and reused;
 * missing prices/links are created, existing ones kept.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = readFileSync(resolve(root, '.secrets/stripe-trilogy.env'), 'utf8');
const KEY = (env.match(/STRIPE_SECRET_KEY=(\S+)/) || [])[1];
if (!KEY) { console.error('No STRIPE_SECRET_KEY in .secrets/stripe-trilogy.env'); process.exit(1); }
const MODE = KEY.startsWith('sk_live_') ? 'live' : 'test';

/** The catalog. Amounts in CAD cents. interval: month | year. */
const CATALOG = [
  { id: 'scanner',      name: '3T Pro Scanner',    desc: 'Live small-cap gapper scanner — real-time data, dual charts, audio alerts.',
    prices: [{ interval: 'month', amount: 17500 }, { interval: 'year', amount: 189000, nick: 'Year upfront (10% off)' }] },
  { id: 'halal',        name: 'Halal 3T Scanner',  desc: 'The 3T engine on a Sharia-compliant, AAOIFI-screened universe.',
    prices: [{ interval: 'month', amount: 20000 }, { interval: 'year', amount: 216000, nick: 'Year upfront (10% off)' }] },
  { id: 'journal',      name: 'Trilogy Journal',   desc: 'Trade logging, live stats, and the 3D Edge Surface.',
    prices: [{ interval: 'month', amount: 10000 }, { interval: 'year', amount: 108000, nick: 'Year upfront (10% off)' }] },
  { id: 'wealth',       name: 'Wealth Builder',    desc: 'The Trilogy Split budget, bill calendar, and savings goals.',
    prices: [{ interval: 'year', amount: 20000 }] },
  { id: 'dividends',    name: 'Dividend Calendar', desc: 'Dividends by month, income vs growth, Wealthsimple sync.',
    prices: [{ interval: 'year', amount: 10000 }] },
  { id: 'reaction-lab', name: 'The Reaction Lab',  desc: 'Macro event reactions minute by minute — 9 releases backtested on years of 1-minute bars.',
    prices: [{ interval: 'month', amount: 5000 }, { interval: 'year', amount: 54000, nick: 'Year upfront (10% off)' }] },
  { id: 'tax-edge-starter', name: 'Trilogy Tax Edge — Starter', desc: 'AI tax agent for traders (CRA + IRS), 25 answers a month, calculators and rulebook.',
    prices: [{ interval: 'month', amount: 3900 }] },
  { id: 'tax-edge-pro', name: 'Trilogy Tax Edge — Pro', desc: 'AI tax agent for traders (CRA + IRS), 50 answers a month, calculators and rulebook.',
    prices: [{ interval: 'month', amount: 6900 }] },
  { id: 'trader-pack',  name: 'Trader Pack',       desc: 'Bundle: 3T Pro Scanner + Trilogy Journal.',
    prices: [{ interval: 'month', amount: 22500 }, { interval: 'year', amount: 243000, nick: 'Year upfront (10% off)' }] },
  { id: 'halal-pack',   name: 'Halal Trader Pack', desc: 'Bundle: Halal 3T Scanner + Trilogy Journal.',
    prices: [{ interval: 'month', amount: 27500 }, { interval: 'year', amount: 297000, nick: 'Year upfront (10% off)' }] },
  { id: 'full-trilogy', name: 'The Full Trilogy',  desc: 'Bundle: either scanner + Journal + a full year of Wealth Builder.',
    prices: [{ interval: 'month', amount: 32500 }, { interval: 'year', amount: 351000, nick: 'Year upfront (10% off)' }] },
];

async function stripe(path, params) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: params ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${KEY}`,
      ...(params && { 'Content-Type': 'application/x-www-form-urlencoded' }),
    },
    body: params && new URLSearchParams(params),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${path}: ${json.error?.message ?? res.status}`);
  return json;
}

const out = { mode: MODE, created: new Date().toISOString(), products: {} };

// existing state, so reruns reuse instead of duplicating
const existingProducts = (await stripe('products?active=true&limit=100')).data;
const existingPrices = (await stripe('prices?active=true&limit=100')).data;
const existingLinks = (await stripe('payment_links?active=true&limit=100')).data;

for (const item of CATALOG) {
  // SaaS (personal use) tax code — required by Stripe Managed Payments
  const TAX_CODE = 'txcd_10103001';
  let product = existingProducts.find(p => p.metadata?.site_id === item.id);
  if (!product) {
    product = await stripe('products', {
      name: item.name, description: item.desc, 'metadata[site_id]': item.id, tax_code: TAX_CODE,
    });
    console.log(`product  + ${item.name}`);
  } else {
    if (product.tax_code !== TAX_CODE) product = await stripe(`products/${product.id}`, { tax_code: TAX_CODE });
    console.log(`product  = ${item.name} (exists)`);
  }

  const entry = { product: product.id, prices: {} };
  for (const pr of item.prices) {
    let price = existingPrices.find(x =>
      x.product === product.id && x.recurring?.interval === pr.interval && x.unit_amount === pr.amount);
    if (!price) {
      price = await stripe('prices', {
        product: product.id, currency: 'cad', unit_amount: String(pr.amount),
        'recurring[interval]': pr.interval, ...(pr.nick && { nickname: pr.nick }),
      });
      console.log(`  price  + ${pr.interval} $${(pr.amount / 100).toLocaleString()} CAD`);
    }
    let link = existingLinks.find(l => l.metadata?.price_id === price.id);
    if (!link) {
      link = await stripe('payment_links', {
        'line_items[0][price]': price.id, 'line_items[0][quantity]': '1',
        'metadata[price_id]': price.id, 'metadata[site_id]': item.id,
      });
      console.log(`  link   + ${link.url}`);
    }
    entry.prices[pr.interval] = { price: price.id, amount: pr.amount, link: link.url };
  }
  out.products[item.id] = entry;
}

const outPath = resolve(root, `.secrets/stripe-catalog.${MODE}.json`);
writeFileSync(outPath, JSON.stringify(out, null, 2));
console.log(`\nmode: ${MODE} — wrote ${outPath}`);
