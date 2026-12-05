// Builds one self-contained HTML file. Repo data is embedded as JSON and rendered with
// textContent on the client, so commit messages and names can never inject markup.

import { esc, renderCard } from './card.js';

const safeJson = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const CSS = `
:root{
  --ink:#201a14; --paper:#fbf1dc; --tomato:#d9472b; --saffron:#f2a516; --pine:#174d3c; --cobalt:#2a3fc4; --clay:#b9623d;
  --display:'Bricolage Grotesque', 'Avenir Next', 'Segoe UI', system-ui, sans-serif;
  --ease-in:cubic-bezier(.2,.8,.2,1); --ease-out:cubic-bezier(.4,0,1,1);
}
*{box-sizing:border-box;margin:0}
html,body{height:100%;background:var(--ink);color:var(--paper);font-family:var(--display);-webkit-font-smoothing:antialiased}
.stage{position:fixed;inset:0;display:grid;place-items:center}
.story{position:relative;width:min(100vw, calc(100dvh * 9 / 16));height:min(100dvh, calc(100vw * 16 / 9));overflow:hidden;border-radius:clamp(0px, (100vw - 600px) * 9, 22px)}
.bars{position:absolute;z-index:5;top:14px;left:14px;right:14px;display:flex;gap:5px}
.bars{color:var(--paper)}
.bar{flex:1;height:4px;border-radius:2px;background:color-mix(in srgb, currentColor 32%, transparent);overflow:hidden}
.bar i{display:block;height:100%;width:0;background:currentColor}
.bar.done i{width:100%}
.bar.now i{width:100%;transition:width .35s var(--ease-in)}
.slide{position:absolute;inset:0;padding:64px 28px 40px;display:flex;flex-direction:column;justify-content:center;gap:18px;opacity:0;visibility:hidden;transform:translateY(18px);transition:opacity .25s var(--ease-out),transform .25s var(--ease-out),visibility 0s .25s}
.slide.on{opacity:1;visibility:visible;transform:none;transition:opacity .45s var(--ease-in),transform .6s var(--ease-in)}
.slide h2{font-size:clamp(22px, 5.4vmin, 30px);font-weight:600;line-height:1.15;max-width:22ch}
.slide p{font-size:clamp(16px, 3.6vmin, 19px);line-height:1.45;max-width:30ch;opacity:.9}
.big{font-size:clamp(64px, 19vmin, 128px);font-weight:800;line-height:.9;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.mid{font-size:clamp(34px, 9vmin, 58px);font-weight:800;line-height:1;letter-spacing:-.02em}
.rows{display:flex;flex-direction:column;gap:10px;width:100%}
.row{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:baseline;font-size:clamp(16px, 3.8vmin, 20px)}
.row b{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row span{font-variant-numeric:tabular-nums;opacity:.85}
.meter{grid-column:1/-1;height:8px;border-radius:4px;background:rgb(32 26 20 / .18);overflow:hidden}
.meter i{display:block;height:100%;background:currentColor}
.hours{display:flex;align-items:flex-end;gap:3px;height:120px;width:100%}
.hours i{flex:1;background:currentColor;border-radius:2px 2px 0 0;min-height:2px;opacity:.45}
.hours i.peak{opacity:1}
.axis{display:flex;justify-content:space-between;font-size:13px;opacity:.75;width:100%}
.cal{display:grid;grid-auto-flow:column;grid-template-rows:repeat(7, 1fr);gap:2px;width:100%;}
.cal i{border-radius:1.5px;background:rgb(251 241 220 / .14)}
.cal i[data-l="1"]{background:rgb(242 165 22 / .45)} .cal i[data-l="2"]{background:rgb(242 165 22 / .7)}
.cal i[data-l="3"]{background:var(--saffron)} .cal i[data-l="4"]{background:var(--paper)}
.words{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:baseline}
.words span{font-weight:700;line-height:1}
.evidence{font-size:clamp(20px, 5vmin, 28px)!important;font-weight:700;opacity:1!important;color:var(--saffron);max-width:20ch!important}
.path{font-family:ui-monospace, 'SF Mono', Menlo, monospace;font-size:.86em}
.nav{position:absolute;inset:0;z-index:4;display:grid;grid-template-columns:1fr 2fr}
.nav button{all:unset;cursor:pointer}
.nav button:focus-visible{outline:3px solid var(--paper);outline-offset:-6px}
.actions{position:relative;z-index:6;display:flex;flex-wrap:wrap;gap:10px;margin-top:6px}
.actions button{font:inherit;font-size:16px;font-weight:700;padding:12px 18px;border-radius:999px;border:2px solid currentColor;background:transparent;color:inherit;cursor:pointer;transition:background .15s, color .15s}
.actions button.primary{background:var(--ink);border-color:var(--ink);color:var(--paper)}
.actions button:hover{background:var(--ink);color:var(--paper);border-color:var(--ink)}
.actions button:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
.cardimg{width:100%;border-radius:10px;box-shadow:0 18px 40px rgb(32 26 20 / .35)}
.hint{position:absolute;z-index:6;bottom:18px;left:0;right:0;text-align:center;font-size:14px;color:var(--paper);opacity:.85}
.t-tomato{background:var(--tomato);color:var(--paper)} .t-pine{background:var(--pine);color:var(--saffron)}
.t-saffron{background:var(--saffron);color:var(--ink)} .t-cobalt{background:var(--cobalt);color:var(--paper)}
.t-paper{background:var(--paper);color:var(--ink)} .t-ink{background:var(--ink);color:var(--paper)} .t-clay{background:var(--clay);color:var(--paper)}
.t-paper .meter, .t-saffron .meter{background:rgb(32 26 20 / .14)}
.t-pine .meter, .t-cobalt .meter, .t-tomato .meter, .t-ink .meter, .t-clay .meter{background:rgb(251 241 220 / .2)}
@media (prefers-reduced-motion: reduce){.slide,.slide.on,.bar.now i{transition:none;transform:none}}
`;

const CLIENT = `
const D = JSON.parse(document.getElementById('data').textContent);
const CARD = JSON.parse(document.getElementById('card').textContent);
const nf = new Intl.NumberFormat('en-US');
const n = (x) => nf.format(x);
const el = (tag, props = {}, kids = []) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'text') e.textContent = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v);
  }
  for (const k of [].concat(kids)) if (k) e.append(k);
  return e;
};
const h2 = (t) => el('h2', { text: t });
const p = (t) => el('p', { text: t });
const big = (t, cls = 'big') => el('div', { class: cls, text: t });
const hourLabel = (h) => (h === 0 ? '12am' : h < 12 ? h + 'am' : h === 12 ? '12pm' : (h - 12) + 'pm');
const dateLabel = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const plural = (k, one, many) => (k === 1 ? one : many);

function meterRows(items, label, value, max) {
  return el('div', { class: 'rows' }, items.map((it) => el('div', { class: 'row' }, [
    el('b', { text: label(it), title: label(it) }), el('span', { text: value(it) }),
    el('div', { class: 'meter' }, el('i', { style: 'width:' + Math.max(3, (max(it) * 100)).toFixed(1) + '%' })),
  ])));
}

function calendar() {
  const start = new Date((D.period.since || D.period.first) + 'T00:00:00Z');
  const end = new Date((D.period.until || D.period.last) + 'T00:00:00Z');
  const startSunday = new Date(start); startSunday.setUTCDate(start.getUTCDate() - start.getUTCDay());
  const counts = Object.values(D.calendar); const max = Math.max(...counts);
  const grid = el('div', { class: 'cal', role: 'img', 'aria-label': D.totals.activeDays + ' active days' });
  const weeks = Math.ceil(((end - startSunday) / 86400000 + 1) / 7);
  grid.style.aspectRatio = Math.max(weeks, 12) + ' / 7.6';
  for (let d = new Date(startSunday); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10); const c = D.calendar[key] || 0;
    const level = c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4));
    grid.append(el('i', { 'data-l': String(level), title: key + ': ' + c }));
  }
  return grid;
}

const T = D.totals;
const net = T.added - T.deleted;
const slides = [
  ['tomato', [p(D.period.label), big(D.repo, 'mid'), h2('Here is the story of what got shipped.'), null]],
  ['pine', [h2('Commits landed'), big(n(T.commits)), p('That is about ' + T.perWeek + ' a week, spread over ' + n(T.activeDays) + ' active ' + plural(T.activeDays, 'day', 'days') + '.')]],
  ['saffron', [h2('Lines written'), big('+' + n(T.added), 'mid'), big('−' + n(T.deleted), 'mid'), p(net >= 0 ? 'The codebase grew by ' + n(net) + ' lines across ' + n(T.filesTouched) + ' files.' : 'The codebase is ' + n(-net) + ' lines lighter than when the period started. Deleting is a feature.')]],
  ['ink', [h2('Every day with a commit'), calendar(), D.busiestDay && p('Busiest day: ' + dateLabel(D.busiestDay.date) + ', with ' + D.busiestDay.commits + ' ' + plural(D.busiestDay.commits, 'commit', 'commits') + '. Busiest month: ' + D.busiestMonth.label + '.')]],
  ['cobalt', [h2('The rhythm'), big(D.rhythm.peakWeekday + 's', 'mid'), p('Peak hour: ' + hourLabel(D.rhythm.peakHour) + '. ' + D.rhythm.nightShare + '% of commits came in after 10pm, ' + D.rhythm.weekendShare + '% on weekends.'),
    el('div', { class: 'hours', 'aria-hidden': 'true' }, D.rhythm.hours.map((v, i) => el('i', { class: i === D.rhythm.peakHour ? 'peak' : '', style: 'height:' + (v / Math.max(...D.rhythm.hours) * 100) + '%' }))),
    el('div', { class: 'axis', 'aria-hidden': 'true' }, ['12am', '6am', '12pm', '6pm', '11pm'].map((t) => el('span', { text: t })))]],
  ['clay', [h2('Longest streak'), big(D.streak.length + ' ' + plural(D.streak.length, 'day', 'days'), 'mid'), D.streak.start && p(D.streak.length > 1 ? 'From ' + dateLabel(D.streak.start) + ' to ' + dateLabel(D.streak.end) + ', without missing a day.' : 'Commits came in bursts rather than streaks.')]],
  ['paper', D.contributors.length > 1
    ? [h2(T.authors + ' people shipped this'), meterRows(D.contributors.slice(0, 5), (c) => c.name, (c) => n(c.commits), (c) => c.commits / D.contributors[0].commits)]
    : [h2('A one-person show'), big(D.contributors[0].name, 'mid'), p('Every single commit, from first to last.')]],
  ['tomato', [h2('The files that never got a rest'), meterRows(D.hotspots.slice(0, 5), (f) => f.path, (f) => n(f.commits) + '×', (f) => f.commits / D.hotspots[0].commits)]],
  ['pine', D.languages.length ? [h2('Spoken in'), big(D.languages[0].name, 'mid'), meterRows(D.languages.slice(0, 5), (l) => l.name, (l) => l.share + '%', (l) => l.share / 100)] : [h2('Spoken in'), p('No recognizable source files changed.')]],
  ['saffron', [h2('What the commit messages kept saying'), el('div', { class: 'words' }, D.words.map((w, i) => el('span', { text: w.word, style: 'font-size:' + (40 - i * 2.2).toFixed(1) + 'px;opacity:' + (1 - i * 0.05).toFixed(2) }))),
    D.types.length && p(D.types.filter((t) => t.type !== 'other').slice(0, 3).map((t) => t.share + '% ' + t.type).join(' · '))]],
  ['cobalt', D.biggest && D.biggest.lines ? [h2('The biggest single commit'), big(n(D.biggest.lines) + ' lines', 'mid'), p('“' + D.biggest.subject + '”'), p('by ' + D.biggest.author + ' on ' + dateLabel(D.biggest.date) + ' (' + D.biggest.hash + ')')] : null],
  ['ink', [h2('This repo’s personality'), big(D.archetype.title, 'mid'), p(D.archetype.line), D.archetype.evidence && el('p', { class: 'evidence', text: D.archetype.evidence })]],
];

const story = document.querySelector('.story');
const bars = el('div', { class: 'bars', 'aria-hidden': 'true' });
const nodes = [];
for (const [theme, kids] of slides) {
  if (!kids) continue;
  const s = el('section', { class: 'slide t-' + theme, 'aria-roledescription': 'slide' }, kids);
  nodes.push(s); story.append(s); bars.append(el('div', { class: 'bar' }, el('i')));
}

// Final share slide.
const blobUrl = URL.createObjectURL(new Blob([CARD], { type: 'image/svg+xml' }));
const save = (url, name) => { const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); };
const slug = D.repo.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
const shareText = D.repo + ' · ' + D.period.label + ': ' + n(T.commits) + ' commits, +' + n(T.added) + ' lines, ' + D.streak.length + '-day streak. Personality: ' + D.archetype.title + '.';
const pngBtn = el('button', { class: 'primary', text: 'Download PNG' });
pngBtn.addEventListener('click', () => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = 2400; c.height = 1260;
    c.getContext('2d').drawImage(img, 0, 0, 2400, 1260);
    c.toBlob((b) => save(URL.createObjectURL(b), slug + '-shipstory.png'), 'image/png');
  };
  img.src = blobUrl;
});
const svgBtn = el('button', { text: 'SVG' });
svgBtn.addEventListener('click', () => save(blobUrl, slug + '-shipstory.svg'));
const copyBtn = el('button', { text: 'Copy text' });
copyBtn.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(shareText); copyBtn.textContent = 'Copied'; } catch { copyBtn.textContent = 'Copy failed'; }
  setTimeout(() => (copyBtn.textContent = 'Copy text'), 1600);
});
const last = el('section', { class: 'slide t-saffron' }, [h2('Your card'), el('img', { class: 'cardimg', src: blobUrl, alt: shareText }), el('div', { class: 'actions' }, [pngBtn, svgBtn, copyBtn])]);
nodes.push(last); story.append(last); bars.append(el('div', { class: 'bar' }, el('i')));
story.prepend(bars);

const hint = el('div', { class: 'hint', text: 'Tap the right side or press → to move' }); story.append(hint);
let i = 0;
function show(k) {
  i = Math.max(0, Math.min(nodes.length - 1, k));
  nodes.forEach((s, j) => { s.classList.toggle('on', j === i); s.inert = j !== i; });
  [...bars.children].forEach((b, j) => { b.classList.toggle('done', j < i); b.classList.toggle('now', j === i); });
  nav.style.display = i === nodes.length - 1 ? 'none' : '';
  hint.hidden = i !== 0;
  bars.style.color = getComputedStyle(nodes[i]).color;
  history.replaceState(null, '', '#' + (i + 1));
}
const nav = el('div', { class: 'nav' });
const back = el('button', { 'aria-label': 'Previous slide' }); back.addEventListener('click', () => show(i - 1));
const fwd = el('button', { 'aria-label': 'Next slide' }); fwd.addEventListener('click', () => show(i + 1));
nav.append(back, fwd); story.append(nav);
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); show(i + 1); }
  if (e.key === 'ArrowLeft') show(i - 1);
  if (e.key === 'Home') show(0);
  if (e.key === 'End') show(nodes.length - 1);
});
show((parseInt(location.hash.slice(1), 10) || 1) - 1);
`;

export function renderHtml(stats) {
  const title = `${stats.repo} · ${stats.period.label} · Shipstory`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(`${stats.totals.commits} commits, ${stats.totals.authors} contributors. A Shipstory for ${stats.repo}.`)}">
<meta name="theme-color" content="#201a14">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap" rel="stylesheet">
<style>${CSS}</style>
</head>
<body>
<main class="stage"><div class="story" aria-live="polite"></div></main>
<script type="application/json" id="data">${safeJson(stats)}</script>
<script type="application/json" id="card">${safeJson(renderCard(stats))}</script>
<script>${CLIENT}</script>
</body>
</html>
`;
}
