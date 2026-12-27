/**
 * Pricing buttons -> the one Trilogy checkout (hosted by the Trilogy Journal).
 *
 * Off for the public until Stripe goes live: everyone keeps the launch list.
 * Turn it on for yourself by opening any page with ?checkout=1 (remembered for
 * this browser tab; ?checkout=0 turns it off). When Stripe is live, set
 * CHECKOUT_LIVE = true and rebuild, and every visitor gets the buttons.
 *
 * With checkout on:
 *  - single tools: "Start 7-day free trial" (monthly; Wealth Builder and the
 *    Dividend Calendar are yearly) and a "Year upfront" link (no trial);
 *  - bundles: a buy button, no trial;
 *  - the launch-list wording is swapped for the checkout offer and the
 *    "one free trial per person" section is shown.
 * Tools not yet on the shared login stay on the launch list (READY below).
 */
import { $$ } from './util';

const CHECKOUT_LIVE = true;
const CHECKOUT_URL = 'https://trilogy-trading-journal-production.up.railway.app/api/checkout';

/** Button label (data-plan) -> catalog product id, and whether that tool is on the shared login yet. */
const PRODUCTS: Record<string, { id: string; yearlyOnly?: boolean; bundle?: boolean; ready: boolean }> = {
  '3T Pro Scanner': { id: 'scanner', ready: true },
  'Halal 3T Scanner': { id: 'halal', ready: true },
  'Trilogy Journal': { id: 'journal', ready: true },
  'The Reaction Lab': { id: 'reaction-lab', ready: true },
  'Trilogy Tax Edge': { id: 'tax-edge-starter', ready: true },
  'Wealth Builder': { id: 'wealth', yearlyOnly: true, ready: true },
  'Dividend Calendar': { id: 'dividends', yearlyOnly: true, ready: true },
  'Trader Pack': { id: 'trader-pack', bundle: true, ready: true },
  'Halal Trader Pack': { id: 'halal-pack', bundle: true, ready: true },
  'The Full Trilogy': { id: 'full-trilogy', bundle: true, ready: true },
};

function enabled(): boolean {
  if (CHECKOUT_LIVE) return true;
  try {
    // Tolerate stray punctuation pasted with the link (e.g. "?checkout=1.").
    const q = (new URLSearchParams(location.search).get('checkout') ?? '').replace(/[^01]/g, '');
    if (q === '1') sessionStorage.setItem('trilogy-checkout', '1');
    if (q === '0') sessionStorage.removeItem('trilogy-checkout');
    return sessionStorage.getItem('trilogy-checkout') === '1';
  } catch {
    return false;
  }
}

export const checkoutLink = (id: string, interval: 'month' | 'year'): string =>
  `${CHECKOUT_URL}?product=${encodeURIComponent(id)}&interval=${interval}`;

/** Must run before initWaitlist(): buttons switched to checkout lose data-plan, so the launch-list handler skips them. */
export function initCheckout(): void {
  if (!enabled()) return;
  document.documentElement.classList.add('checkout-on');

  // Single tools in the plan grid (and the homepage audience cards for bundles).
  $$<HTMLAnchorElement>('a[data-plan]').forEach(a => {
    const p = PRODUCTS[a.dataset.plan ?? ''];
    if (!p || !p.ready) return;
    a.href = checkoutLink(p.id, p.yearlyOnly ? 'year' : 'month');
    a.removeAttribute('data-plan');
    // Plan-grid buttons are single tools; the homepage audience cards (bundles) keep their own text.
    if (!p.bundle && a.classList.contains('btn')) {
      a.textContent = 'Start 7-day free trial';
      // "Year upfront" line above the button becomes the yearly checkout (no trial on prepaid years).
      const yr = a.closest('.plan')?.querySelector<HTMLElement>('.yr-deal');
      if (yr && !p.yearlyOnly && !yr.querySelector('a')) {
        const y = document.createElement('a');
        y.className = 'yr-link';
        if (p.id === 'tax-edge-starter') {
          // Tax Edge has no yearly plan; the line under its price is the Pro tier.
          y.href = checkoutLink('tax-edge-pro', 'month');
          y.textContent = 'Start with Pro';
        } else {
          y.href = checkoutLink(p.id, 'year');
          y.textContent = 'Pay yearly';
        }
        yr.appendChild(y);
      }
    }
  });

  // Bundle cards have no button of their own: add one.
  $$<HTMLElement>('.bundle').forEach(card => {
    const name = card.querySelector('h3')?.textContent?.trim() ?? '';
    const p = PRODUCTS[name];
    if (!p || !p.ready || card.querySelector('.b-buy')) return;
    const row = document.createElement('div');
    row.className = 'b-buy';
    row.innerHTML = `<a class="btn btn-brand" href="${checkoutLink(p.id, 'month')}">Get ${name.startsWith("The ") ? "" : "the "}${name}</a>` +
      `<a class="yr-link" href="${checkoutLink(p.id, 'year')}">or pay the year upfront</a>`;
    card.appendChild(row);
  });

  // Swap the refund wording for the trial offer.
  $$<HTMLElement>('[data-when="launchlist"]').forEach(el => { el.hidden = true; });
  $$<HTMLElement>('[data-when="checkout"]').forEach(el => { el.hidden = false; });
}
