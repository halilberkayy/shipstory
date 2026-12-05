// 1200x630 share card as a standalone SVG (system fonts only, so it renders the same everywhere).

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

export const fmt = (n) => new Intl.NumberFormat('en-US').format(n);

const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export function renderCard(stats) {
  const t = stats.totals;
  const font = "font-family=\"'Avenir Next', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif\"";
  const cells = [
    [fmt(t.commits), 'commits'],
    [`+${fmt(t.added)}`, 'lines added'],
    [`${stats.streak.length}d`, 'longest streak'],
    [String(t.authors), t.authors === 1 ? 'contributor' : 'contributors'],
  ];
  // Lay the stats out left to right with widths estimated from character counts, shrinking if needed.
  const estimate = (value, label, size) => Math.max(value.length * size * 0.62, label.length * 24 * 0.52);
  let size = 64;
  while (size > 36 && cells.reduce((w, [v, l]) => w + estimate(v, l, size) + 56, -56) > 1056) size -= 4;
  let x = 72;
  const cellSvg = cells
    .map(([value, label]) => {
      const at = x;
      x += estimate(value, label, size) + 56;
      return `<text x="${Math.round(at)}" y="430" ${font} font-size="${size}" font-weight="800" fill="#fbf1dc">${esc(value)}</text>
  <text x="${Math.round(at)}" y="470" ${font} font-size="24" fill="#fbf1dc" opacity="0.82">${esc(label)}</text>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#d9472b"/>
  <circle cx="1080" cy="90" r="210" fill="#f2a516"/>
  <circle cx="1080" cy="90" r="120" fill="#174d3c"/>
  <text x="72" y="120" ${font} font-size="30" font-weight="600" fill="#fbf1dc">${esc(clip(stats.period.label, 40))}</text>
  <text x="72" y="210" ${font} font-size="76" font-weight="800" fill="#fbf1dc">${esc(clip(stats.repo, 26))}</text>
  <text x="72" y="290" ${font} font-size="40" font-weight="700" fill="#201a14">${esc(stats.archetype.title)}</text>
  ${cellSvg}
  <rect x="0" y="560" width="1200" height="70" fill="#201a14"/>
  <text x="72" y="604" ${font} font-size="24" fill="#fbf1dc">Made with Shipstory · github.com/halilberkayy/shipstory</text>
</svg>`;
}
