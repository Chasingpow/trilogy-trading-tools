/**
 * Homepage behaviour (src/home.html): films play only on screen, the monitor
 * push-in, windows settling flat, and the "Build your stack" price builder.
 */
import { $, $$, reduced } from './util';
import { initLegalDialogs, initMobileNav } from './chrome';
import { initTicker } from './ticker';
import { checkoutLink } from './checkout';

const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

/** Films download and play only while visible. Data Saver keeps the still frame. */
function initFilms(): void {
  const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
    || matchMedia('(prefers-reduced-data: reduce)').matches;
  if (reduced || saveData || !('IntersectionObserver' in window)) return;
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    const v = e.target as HTMLVideoElement;
    if (e.isIntersecting) v.play().catch(() => { /* still frame stays up */ });
    else v.pause();
  }), { threshold: 0.15 });
  $$<HTMLVideoElement>('video[data-play]').forEach(v => seen.observe(v));
}

/** Everything tied to scroll position, once per frame. */
function initScroll(): void {
  const nav = $('#siteNav');
  const push = $('#push'), set = $('#set'), title = $('#roomTitle'), ridge = $('#ridge');
  const tilt = $$('[data-tilt]');
  const wide = matchMedia('(min-width:821px) and (min-aspect-ratio:1/1)');

  /** The camera walks up to the monitor until the scanner footage fills the view. */
  function room(): void {
    if (!push || !set || !title) return;
    if (reduced || !wide.matches) {
      set.style.transform = title.style.opacity = title.style.transform = '';
      push.style.setProperty('--edge', '1');
      return;
    }
    const k = clamp01(-push.getBoundingClientRect().top / (push.offsetHeight - innerHeight));
    const t = Math.min(1, k / 0.86), ease = t * t * (3 - 2 * t);
    // the screen is 39.56% x 34.12% of the photo
    const full = Math.min(innerWidth * 0.965 / (set.offsetWidth * 0.3956), (innerHeight - 88) / (set.offsetHeight * 0.3412));
    set.style.transform = `translateY(${(ease * 36).toFixed(1)}px) scale(${Math.exp(Math.log(full) * ease).toFixed(4)})`;
    title.style.opacity = String(Math.max(0, 1 - k * 4.2));
    title.style.transform = `translateY(${(-k * 160).toFixed(0)}px)`;
    push.style.setProperty('--edge', (1 - ease).toFixed(3));
  }

  let queued = 0;
  const frame = (): void => {
    queued = 0;
    nav?.classList.toggle('on', scrollY > 40);
    room();
    if (reduced) return;
    if (ridge?.parentElement) {
      const b = ridge.parentElement.getBoundingClientRect();
      const mid = (b.top + b.height / 2 - innerHeight / 2) / innerHeight;
      ridge.style.transform = `translateY(${(Math.max(-1, Math.min(1, mid)) * -5).toFixed(2)}%)`;
    }
    for (const w of tilt) {
      const p = w.parentElement;
      if (!p) continue;
      const top = p.getBoundingClientRect().top + w.offsetTop - p.offsetTop;
      const k = clamp01((top - innerHeight * 0.3) / (innerHeight * 0.7));
      w.style.transform = k ? `perspective(1400px) rotateX(${(k * 16).toFixed(2)}deg) scale(${(1 - k * 0.06).toFixed(4)})` : 'none';
    }
  };
  addEventListener('scroll', () => { if (!queued) queued = requestAnimationFrame(frame); }, { passive: true });
  addEventListener('resize', frame);
  frame();
}

// ---------- price builder ----------
// Prices must match the plans in template.html and the Stripe catalog.
interface Tool { key: string; name: string; price: number; per: 'mo' | 'yr'; product: string; }
interface Bundle { name: string; price: number; covers: string[]; product: string; }

const TOOLS: Tool[] = [
  { key: 'scanner', name: '3T Pro Scanner', price: 175, per: 'mo', product: 'scanner' },
  { key: 'halal', name: 'Halal 3T Scanner', price: 200, per: 'mo', product: 'halal' },
  { key: 'journal', name: 'Trilogy Journal', price: 100, per: 'mo', product: 'journal' },
  { key: 'lab', name: 'The Reaction Lab', price: 50, per: 'mo', product: 'reaction-lab' },
  { key: 'tax', name: 'Trilogy Tax Edge, Starter', price: 39, per: 'mo', product: 'tax-edge-starter' },
  { key: 'wealth', name: 'Wealth Builder', price: 200, per: 'yr', product: 'wealth' },
  { key: 'div', name: 'Dividend Calendar', price: 100, per: 'yr', product: 'dividends' },
];
const BUNDLES: Bundle[] = [
  { name: 'Trader Pack', price: 225, covers: ['scanner', 'journal'], product: 'trader-pack' },
  { name: 'Halal Trader Pack', price: 275, covers: ['halal', 'journal'], product: 'halal-pack' },
  { name: 'The Full Trilogy', price: 325, covers: ['scanner', 'halal', 'journal', 'wealth'], product: 'full-trilogy' },
];

const money = (n: number): string => '$' + n.toLocaleString('en-CA');
const list = (a: string[]): string => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

/** Monthly and yearly cost of a selection, with one bundle applied or none. */
function cost(picked: Tool[], bundle: Bundle | null): { month: number; year: number; firstYear: number } {
  let month = bundle ? bundle.price : 0, year = 0;
  for (const t of picked) {
    if (bundle?.covers.includes(t.key)) continue;
    if (t.per === 'mo') month += t.price; else year += t.price;
  }
  return { month, year, firstYear: month * 12 + year };
}

function initBuilder(): void {
  const pick = $('#pick'), name = $('#sName'), price = $('#sPrice'), lines = $('#sLines');
  const save = $('#sSave'), what = $('#sWhat'), go = $<HTMLAnchorElement>('#sGo'), term = $('#sTerm');
  if (!pick || !name || !price || !lines || !save || !what || !go || !term) return;

  pick.insertAdjacentHTML('beforeend', TOOLS.map(t =>
    `<label><input type="checkbox" id="t-${t.key}"${t.key === 'scanner' || t.key === 'journal' ? ' checked' : ''}>${t.name}<span>${money(t.price)}/${t.per}</span></label>`).join(''));
  const boxes = new Map(TOOLS.map(t => [t.key, $<HTMLInputElement>(`#t-${t.key}`)]));

  const draw = (): void => {
    const picked = TOOLS.filter(t => boxes.get(t.key)?.checked);
    const plain = cost(picked, null);
    let best: Bundle | null = null, c = plain;
    for (const b of BUNDLES) {
      if (!picked.some(t => b.covers.includes(t.key))) continue;
      const k = cost(picked, b);
      if (k.firstYear < c.firstYear) { c = k; best = b; }
    }
    const bundle = best as Bundle | null;
    const rest = picked.filter(t => !bundle?.covers.includes(t.key));
    const extra = bundle ? TOOLS.filter(t => bundle.covers.includes(t.key) && !picked.includes(t)) : [];
    const single = picked.length === 1 && !bundle;

    /** One checkout per row: bundles and tools are separate subscriptions. */
    const items = [
      ...(bundle ? [{ label: bundle.name, cost: `${money(bundle.price)}/mo`, href: checkoutLink(bundle.product, 'month') }] : []),
      ...rest.map(t => ({ label: t.name, cost: `${money(t.price)}/${t.per}`, href: checkoutLink(t.product, t.per === 'yr' ? 'year' : 'month') })),
    ];
    const several = items.length > 1;

    name.textContent = !picked.length ? 'Nothing picked yet'
      : bundle ? bundle.name + (rest.length ? ` + ${rest.length} more` : '')
      : single ? picked[0].name : `${picked.length} tools`;
    // monthly and yearly prices stay separate; the first-year total is what makes two stacks comparable
    price.innerHTML = !picked.length ? '$0' : [
      c.month ? `<span>${money(c.month)}<small>CAD a month</small></span>` : '',
      c.year ? `<span>${money(c.year)}<small>CAD once a year</small></span>` : '',
    ].filter(Boolean).join('<i>+</i>');
    lines.innerHTML = items.map(i =>
      `<li><span>${i.label}${several ? `<a href="${i.href}">Check out<span class="sr"> ${i.label}</span></a>` : ''}</span><b>${i.cost}</b></li>`).join('')
      + (bundle || several ? `<li class="tot"><span>First year in total</span><b>${money(c.firstYear)}</b></li>` : '');
    lines.hidden = !picked.length || single;
    save.textContent = bundle ? `Saves about ${money(Math.round((plain.firstYear - c.firstYear) / 12))} a month over buying separately.` : '';
    save.hidden = !bundle;
    what.textContent = !picked.length ? 'Tick at least one tool to see a price.'
      : bundle ? `The bundle covers ${list(TOOLS.filter(t => bundle.covers.includes(t.key)).map(t => t.name))}.`
        + (extra.length ? ` That includes ${list(extra.map(t => t.name))}, which you didn't tick.` : '')
        + (bundle.covers.includes('wealth') ? ' Wealth Builder is free while the bundle is active.' : '')
      : '';
    what.hidden = picked.length > 0 && !bundle;
    go.hidden = several;
    go.href = items.length === 1 ? items[0].href : '/pricing/';
    go.textContent = single ? 'Start 7-day free trial' : bundle ? `Get ${bundle.name.startsWith('The ') ? '' : 'the '}${bundle.name}` : 'See all plans';
    term.textContent = single ? 'Card up front. Charged on day 8 unless you cancel.'
      : several ? `Each line is its own subscription with its own checkout.${bundle ? ' Bundles start right away, with no trial.' : ''} The 7-day free trial covers one tool per person.`
      : bundle ? 'Bundles start right away, with no trial.' : '';
  };
  pick.addEventListener('change', draw);
  draw();
}

initMobileNav();
initLegalDialogs();
initTicker();
initFilms();
initScroll();
initBuilder();
