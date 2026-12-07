/** One-off: add Reaction Lab + Tax Edge columns and rows to the compare matrix. */
import { readFileSync, writeFileSync } from 'node:fs';
const p = new URL('../src/template.html', import.meta.url);
let html = readFileSync(p, 'utf8');

const start = html.indexOf('<div class="matrix" id="compare">');
const end = html.indexOf('</table>', start);
let m = html.slice(start, end);

const NO = '<td class="n" aria-label="Not included">—</td>';
const YES = '<td class="y" aria-label="Included">✓</td>';

// header: two new columns after Dividend Calendar (before the bundles)
m = m.replace(
  '<th scope="col">Dividend Calendar<span>$100/yr</span></th>',
  '<th scope="col">Dividend Calendar<span>$100/yr</span></th><th scope="col">The Reaction Lab<span>$50/mo</span></th><th scope="col">Tax Edge<span>$39–69/mo</span></th>',
);

// body rows: insert two "—" cells in the same position (after the 5th data cell)
m = m.replace(/(<tr><th scope="row">(?!Macro|AI tax)[^<]*<\/th>(?:<td[^>]*>[^<]*<\/td>){5})/g, `$1${NO}${NO}`);

// two new feature rows before </tbody>
const rlRow = `<tr><th scope="row">Macro event reaction stats (NFP, CPI, FOMC + 6 more)</th>${NO.repeat(5)}${YES}${NO}${NO.repeat(3)}</tr>`;
const teRow = `<tr><th scope="row">AI tax agent — CRA &amp; IRS answers, cited</th>${NO.repeat(5)}${NO}${YES}${NO.repeat(3)}</tr>`;
m = m.replace('</tbody>', `${rlRow}\n          ${teRow}\n          </tbody>`);

html = html.slice(0, start) + m + html.slice(end);
writeFileSync(p, html);

// sanity: every row must now have 10 cells
const rows = [...html.slice(start, html.indexOf('</table>', start)).matchAll(/<tr><th scope="row"[\s\S]*?<\/tr>/g)];
for (const r of rows) {
  const n = (r[0].match(/<td/g) || []).length;
  if (n !== 10) { console.error('BAD ROW (' + n + ' cells):', r[0].slice(0, 80)); process.exit(1); }
}
console.log('matrix ok:', rows.length, 'rows x 10 cells');
