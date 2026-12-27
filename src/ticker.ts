/** Ticker tape under the homepage film: the day's real top movers, or nothing at all. */
import { $ } from './util';

interface TickerEntry {
  symbol: string;
  company: string;
  price: number;
  changePct: number;
}

function render(track: HTMLElement, entries: TickerEntry[], label?: string): void {
  const cells = entries.map(({ symbol, company, price, changePct }) => {
    const up = changePct >= 0;
    return (
      `<span class="tk"><b>${symbol}</b><span class="px num">${price.toFixed(2)}</span>` +
      `<span class="chg num ${up ? 'up' : 'dn'}">${up ? '▲' : '▼'} ${up ? '+' : ''}${changePct.toFixed(2)}%</span>` +
      `<span class="fl">${company.toUpperCase()}</span></span>`
    );
  });
  if (label) cells.unshift(`<span class="tk"><b class="tape-label">${label}</b></span>`);
  const half = cells.join('');
  track.innerHTML = half + half;   // doubled so the CSS loop is seamless
}

interface MoversFile { updated: string; entries: TickerEntry[]; }

export function initTicker(): void {
  const track = $('#tickerTrack');
  if (!track) return;
  // Real daily movers, refreshed each trading day by .github/workflows/movers.yml.
  // The strip stays hidden until they load, so nothing made up is ever shown.
  fetch('/ticker-data.json', { cache: 'no-store' })
    .then(r => (r.ok ? (r.json() as Promise<MoversFile>) : Promise.reject(new Error(String(r.status)))))
    .then(data => {
      if (!Array.isArray(data.entries) || data.entries.length < 4) return;
      const [y, m, d] = data.updated.split('-').map(Number);
      const label = new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      render(track, data.entries, `Top movers, ${label}`);
      const strip = $('#ticker');
      if (strip) strip.hidden = false;
    })
    .catch(() => { /* strip stays hidden */ });
}
