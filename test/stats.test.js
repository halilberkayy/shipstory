import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLog, normalizePath, toRemoteUrl, repoNameFrom } from '../src/git.js';
import { computeStats, longestStreak, localParts, classify, isBot, pickArchetype } from '../src/stats.js';

const RS = '\x1e';
const US = '\x1f';
const entry = (hash, name, email, date, subject, numstat = '') =>
  `${RS}${[hash, name, email, date, subject].join(US)}\n${numstat}`;

test('parseLog reads headers, numstat and binary files', () => {
  const raw = entry('a'.repeat(40), 'Ada', 'ada@x.dev', '2026-03-01T23:10:00+03:00', 'feat: add parser', '10\t2\tsrc/a.js\n-\t-\tlogo.png\n') +
    entry('b'.repeat(40), 'Bob', 'bob@x.dev', '2026-03-02T10:00:00+00:00', 'fix crash');
  const commits = parseLog(raw);
  assert.equal(commits.length, 2);
  assert.deepEqual(commits[0].files[0], { path: 'src/a.js', added: 10, deleted: 2, binary: false });
  assert.equal(commits[0].files[1].binary, true);
  assert.equal(commits[1].files.length, 0);
});

test('normalizePath handles rename notation', () => {
  assert.equal(normalizePath('src/{old => new}/f.js'), 'src/new/f.js');
  assert.equal(normalizePath('a.js => b.js'), 'b.js');
});

test('repo inputs resolve to clone URLs and names', () => {
  assert.equal(toRemoteUrl('vercel/next.js'), 'https://github.com/vercel/next.js.git');
  assert.equal(toRemoteUrl('https://github.com/a/b/tree/main'), 'https://github.com/a/b.git');
  assert.equal(toRemoteUrl('./local'), null);
  assert.equal(repoNameFrom('https://github.com/a/b.git'), 'a/b');
});

test('localParts keeps the author wall clock', () => {
  assert.deepEqual(localParts('2026-03-01T23:10:00+03:00'), { day: '2026-03-01', year: 2026, month: 2, hour: 23, weekday: 0 });
});

test('longestStreak finds consecutive days', () => {
  assert.deepEqual(longestStreak(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-10', '2026-01-02']),
    { length: 3, start: '2026-01-01', end: '2026-01-03' });
  assert.equal(longestStreak([]).length, 0);
});

test('classify and isBot', () => {
  assert.equal(classify('feat(ui): new button'), 'feat');
  assert.equal(classify('Fix null pointer'), 'fix');
  assert.equal(classify('Refactor router'), 'refactor');
  assert.ok(isBot('dependabot[bot]', '49699333+dependabot[bot]@users.noreply.github.com'));
  assert.ok(!isBot('Ada', 'ada@x.dev'));
});

test('pickArchetype prefers the strongest signal', () => {
  const base = { nightShare: 0, weekendShare: 0, fixShare: 0, featShare: 0, added: 10, deleted: 0, streak: 1 };
  assert.equal(pickArchetype(base).id, 'steady-shippers');
  assert.equal(pickArchetype({ ...base, nightShare: 0.6, fixShare: 0.35 }).id, 'night-owls');
});

test('computeStats aggregates and skips lockfiles and bots', () => {
  const commits = [
    { hash: '1'.repeat(40), name: 'Ada', email: 'ada@x.dev', date: '2026-01-05T23:00:00+01:00', subject: 'feat: parser tokens', files: [{ path: 'src/p.ts', added: 100, deleted: 0 }, { path: 'pnpm-lock.yaml', added: 5000, deleted: 0 }] },
    { hash: '2'.repeat(40), name: 'Ada', email: 'ADA@x.dev', date: '2026-01-06T09:00:00+01:00', subject: 'fix parser tokens', files: [{ path: 'src/p.ts', added: 3, deleted: 7 }] },
    { hash: '3'.repeat(40), name: 'Bo', email: 'bo@x.dev', date: '2026-01-07T09:00:00+01:00', subject: 'docs: readme', files: [{ path: 'README.md', added: 20, deleted: 1 }] },
    { hash: '4'.repeat(40), name: 'renovate[bot]', email: 'bot@renovate', date: '2026-01-07T09:00:00+01:00', subject: 'chore(deps): bump', files: [] },
  ];
  const s = computeStats(commits, { repo: 'a/b', period: { label: 'Jan', since: '2026-01-01', until: '2026-01-31' } });
  assert.equal(s.totals.commits, 3);
  assert.equal(s.totals.authors, 2);
  assert.equal(s.totals.added, 123);
  assert.equal(s.totals.deleted, 8);
  assert.equal(s.streak.length, 3);
  assert.equal(s.hotspots[0].path, 'src/p.ts');
  assert.equal(s.languages[0].name, 'TypeScript');
  assert.equal(s.contributors[0].name, 'Ada');
  assert.equal(s.biggest.lines, 100);
  assert.ok(s.words.some((w) => w.word === 'parser'));
  assert.equal(computeStats([], { repo: 'x', period: { label: '' } }), null);
});
