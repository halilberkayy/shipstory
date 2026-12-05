// Pure functions: commits in, story data out. No I/O here so everything is unit-testable.

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const LANGUAGES = {
  ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript',
  js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  py: 'Python', rb: 'Ruby', go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', kts: 'Kotlin',
  swift: 'Swift', m: 'Objective-C', mm: 'Objective-C', c: 'C', h: 'C', cc: 'C++', cpp: 'C++', hpp: 'C++',
  cs: 'C#', fs: 'F#', php: 'PHP', dart: 'Dart', scala: 'Scala', ex: 'Elixir', exs: 'Elixir', erl: 'Erlang',
  clj: 'Clojure', hs: 'Haskell', lua: 'Lua', r: 'R', jl: 'Julia', zig: 'Zig', nim: 'Nim', sol: 'Solidity',
  vue: 'Vue', svelte: 'Svelte', astro: 'Astro', html: 'HTML', css: 'CSS', scss: 'SCSS', sass: 'SCSS', less: 'Less',
  sql: 'SQL', sh: 'Shell', bash: 'Shell', zsh: 'Shell', ps1: 'PowerShell', md: 'Markdown', mdx: 'Markdown',
  json: 'JSON', yml: 'YAML', yaml: 'YAML', toml: 'TOML', xml: 'XML', gradle: 'Gradle', tf: 'Terraform',
  proto: 'Protobuf', graphql: 'GraphQL', gql: 'GraphQL', ipynb: 'Jupyter',
};

const SKIP_FILES = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|Cargo\.lock|poetry\.lock|uv\.lock|composer\.lock|Gemfile\.lock|go\.sum|pubspec\.lock|Podfile\.lock)$|(^|\/)(dist|build|vendor|node_modules)\//;

const STOPWORDS = new Set(('a an the and or but of to in on at for from with by into onto as is are was were be been it its this that these those ' +
  'add adds added update updates updated fix fixes fixed remove removed use using make makes made move moved change changes changed ' +
  'some more less new old not no yes all any via when if then else also just still only up down out over per vs v wip merge branch ' +
  'pull request feat chore docs refactor test tests style perf ci build revert into our we you i my me').split(' '));

const BOT = /\[bot\]|^dependabot|^renovate|github-actions|^greenkeeper|^snyk-bot|^semantic-release/i;

export function isBot(name = '', email = '') {
  return BOT.test(name) || BOT.test(email);
}

/** Local wall-clock parts of an ISO date with offset, e.g. 2026-03-04T23:10:00+03:00 → hour 23 in the author's zone. */
export function localParts(iso) {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2})/);
  if (!m) throw new Error(`Unexpected date: ${iso}`);
  const [, y, mo, d, h] = m.map(Number);
  const weekday = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  return { day: `${m[1]}-${m[2]}-${m[3]}`, year: y, month: mo - 1, hour: h, weekday };
}

function dayDiff(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

export function longestStreak(days) {
  const sorted = [...new Set(days)].sort();
  let best = { length: 0, start: null, end: null };
  let start = sorted[0];
  let len = sorted.length ? 1 : 0;
  for (let i = 1; i <= sorted.length; i++) {
    if (i < sorted.length && dayDiff(sorted[i - 1], sorted[i]) === 1) {
      len++;
      continue;
    }
    if (len > best.length) best = { length: len, start, end: sorted[i - 1] };
    start = sorted[i];
    len = 1;
  }
  return best;
}

export function languageOf(file) {
  const base = file.split('/').pop();
  if (base === 'Dockerfile') return 'Dockerfile';
  if (base === 'Makefile') return 'Makefile';
  const ext = base.includes('.') ? base.split('.').pop().toLowerCase() : '';
  return LANGUAGES[ext] || null;
}

const top = (map, n, key = 'value') =>
  [...map.entries()].map(([name, v]) => (typeof v === 'object' ? { name, ...v } : { name, [key]: v }))
    .sort((a, b) => (b[key] ?? 0) - (a[key] ?? 0)).slice(0, n);

const inc = (map, k, by = 1) => map.set(k, (map.get(k) || 0) + by);

export function classify(subject) {
  const s = subject.toLowerCase();
  const conv = s.match(/^(\w+)(\([^)]*\))?!?:/);
  if (conv) return conv[1];
  if (/\b(fix|bug|hotfix|patch|crash|broken|typo|issue)/.test(s)) return 'fix';
  if (/\b(add|implement|introduce|support|create|new)\b/.test(s)) return 'feat';
  if (/\b(refactor|cleanup|clean up|rename|restructure|simplif)/.test(s)) return 'refactor';
  if (/\b(doc|readme|changelog)/.test(s)) return 'docs';
  if (/\b(test|spec)\b/.test(s)) return 'test';
  if (/\b(bump|upgrade|deps?|dependenc)/.test(s)) return 'chore';
  return 'other';
}

const ARCHETYPES = [
  { id: 'night-owls', title: 'Night Owls', line: 'Most of the real work happened after dark.', score: (s) => s.nightShare / 0.25 },
  { id: 'weekend-warriors', title: 'Weekend Warriors', line: 'Saturdays and Sundays were not days off.', score: (s) => s.weekendShare / 0.3 },
  { id: 'bug-hunters', title: 'Bug Hunters', line: 'If it broke, it did not stay broken for long.', score: (s) => s.fixShare / 0.3 },
  { id: 'demolition-crew', title: 'Demolition Crew', line: 'More code left than arrived. The best kind of progress.', score: (s) => (s.deleted > s.added && s.deleted > 500 ? 1.2 : 0) },
  { id: 'feature-factory', title: 'Feature Factory', line: 'New things kept landing, week after week.', score: (s) => s.featShare / 0.35 },
  { id: 'marathon-runners', title: 'Marathon Runners', line: 'Showing up every single day is a strategy.', score: (s) => s.streak / 30 },
];

export function pickArchetype(signals) {
  let best = { id: 'steady-shippers', title: 'Steady Shippers', line: 'No drama. Just a steady stream of commits.', score: 1 };
  for (const a of ARCHETYPES) {
    const score = a.score(signals);
    if (score >= 1 && score > best.score) best = { id: a.id, title: a.title, line: a.line, score };
  }
  const { score, ...rest } = best;
  return rest;
}

/**
 * @param {Array} commits parsed commits
 * @param {{repo: string, period: {label: string, since?: string, until?: string}, includeBots?: boolean}} meta
 */
export function computeStats(commits, meta) {
  const list = commits.filter((c) => meta.includeBots || !isBot(c.name, c.email));
  if (list.length === 0) return null;

  const authors = new Map();
  const files = new Map();
  const langs = new Map();
  const days = new Map();
  const months = new Map();
  const words = new Map();
  const types = new Map();
  const hours = new Array(24).fill(0);
  const weekdays = new Array(7).fill(0);
  let added = 0;
  let deleted = 0;
  let night = 0;
  let weekend = 0;
  let biggest = null;

  for (const c of list) {
    const p = localParts(c.date);
    const key = (c.email || c.name).toLowerCase();
    const a = authors.get(key) || { name: c.name, commits: 0, added: 0, deleted: 0 };
    a.commits++;
    hours[p.hour]++;
    weekdays[p.weekday]++;
    inc(days, p.day);
    inc(months, `${p.year}-${String(p.month + 1).padStart(2, '0')}`);
    if (p.hour >= 22 || p.hour < 5) night++;
    if (p.weekday === 0 || p.weekday === 6) weekend++;
    inc(types, classify(c.subject));
    for (const w of c.subject.toLowerCase().replace(/^\w+(\([^)]*\))?!?:/, '').match(/[a-z][a-z0-9-]{2,}/g) || []) {
      if (!STOPWORDS.has(w)) inc(words, w);
    }

    let size = 0;
    for (const f of c.files) {
      if (SKIP_FILES.test(f.path)) continue;
      size += f.added + f.deleted;
      added += f.added;
      deleted += f.deleted;
      a.added += f.added;
      a.deleted += f.deleted;
      const entry = files.get(f.path) || { commits: 0, lines: 0 };
      entry.commits++;
      entry.lines += f.added + f.deleted;
      files.set(f.path, entry);
      const lang = languageOf(f.path);
      if (lang) inc(langs, lang, f.added + f.deleted);
    }
    authors.set(key, a);
    if (!biggest || size > biggest.lines) biggest = { lines: size, subject: c.subject, author: c.name, date: p.day, hash: c.hash.slice(0, 7) };
  }

  const sortedDays = [...days.keys()].sort();
  const streak = longestStreak(sortedDays);
  const busiestDay = top(days, 1)[0];
  const busiestMonth = top(months, 1)[0];
  const peakHour = hours.indexOf(Math.max(...hours));
  const peakWeekday = weekdays.indexOf(Math.max(...weekdays));
  const typeTotal = list.length;
  const share = (t) => (types.get(t) || 0) / typeTotal;
  const first = sortedDays[0];
  const last = sortedDays[sortedDays.length - 1];
  const spanDays = Math.max(1, dayDiff(meta.period.since || first, meta.period.until || last) + 1);
  const langTotal = [...langs.values()].reduce((s, v) => s + v, 0) || 1;

  const signals = {
    nightShare: night / list.length,
    weekendShare: weekend / list.length,
    fixShare: share('fix'),
    featShare: share('feat'),
    added,
    deleted,
    streak: streak.length,
  };

  const result = {
    repo: meta.repo,
    period: { ...meta.period, first, last, spanDays },
    totals: {
      commits: list.length,
      authors: authors.size,
      added,
      deleted,
      filesTouched: files.size,
      activeDays: days.size,
      perWeek: Math.round((list.length / spanDays) * 7 * 10) / 10,
    },
    contributors: top(authors, 8, 'commits'),
    hotspots: top(files, 6, 'commits').map((f) => ({ path: f.name, commits: f.commits, lines: f.lines })),
    languages: top(langs, 6).map((l) => ({ name: l.name, share: Math.round((l.value / langTotal) * 1000) / 10 })),
    rhythm: {
      hours,
      weekdays,
      peakHour,
      peakWeekday: WEEKDAYS[peakWeekday],
      nightShare: Math.round(signals.nightShare * 100),
      weekendShare: Math.round(signals.weekendShare * 100),
    },
    calendar: Object.fromEntries(days),
    busiestDay: busiestDay && { date: busiestDay.name, commits: busiestDay.value },
    busiestMonth: busiestMonth && {
      key: busiestMonth.name,
      label: `${MONTHS[Number(busiestMonth.name.slice(5)) - 1]} ${busiestMonth.name.slice(0, 4)}`,
      commits: busiestMonth.value,
    },
    streak,
    biggest,
    words: top(words, 12).filter((w) => w.value > 1).map((w) => ({ word: w.name, count: w.value })),
    types: top(types, 8).map((t) => ({ type: t.name, share: Math.round((t.value / typeTotal) * 100) })),
    archetype: { ...pickArchetype(signals), evidence: null },
  };
  const pct = (x) => `${Math.round(x * 100)}%`;
  result.archetype.evidence = {
    'night-owls': `${pct(signals.nightShare)} of commits landed between 10pm and 5am.`,
    'weekend-warriors': `${pct(signals.weekendShare)} of commits landed on a Saturday or Sunday.`,
    'bug-hunters': `${pct(signals.fixShare)} of commits were fixes.`,
    'demolition-crew': `${signals.deleted.toLocaleString('en-US')} lines deleted, ${signals.added.toLocaleString('en-US')} added.`,
    'feature-factory': `${pct(signals.featShare)} of commits added something new.`,
    'marathon-runners': `A ${signals.streak}-day streak without a single day off.`,
    'steady-shippers': `About ${result.totals.perWeek} commits a week, no spikes needed.`,
  }[result.archetype.id];
  return result;
}
