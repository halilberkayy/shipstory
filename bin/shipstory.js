#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { openRepo, readCommits } from '../src/git.js';
import { computeStats } from '../src/stats.js';
import { renderHtml } from '../src/render.js';
import { renderCard } from '../src/card.js';

const HELP = `shipstory: turn any git repository's history into a shareable story.

Usage
  npx shipstory [repo] [options]

  repo   a local folder (default: .), owner/name, or a GitHub/git URL

Options
  --year <yyyy>     tell the story of one calendar year
  --since <date>    start date (YYYY-MM-DD). Default: 12 months ago
  --until <date>    end date (YYYY-MM-DD). Default: today
  --all             use the whole history
  --out <file>      output HTML file (default: shipstory-<repo>.html)
  --card <file>     also write the share card as SVG
  --json            print the computed stats as JSON instead of writing HTML
  --include-bots    keep dependabot, renovate and other bot commits
  --open            open the result in your browser
  -h, --help        show this help
  -v, --version     show the version
`;

const iso = (d) => d.toISOString().slice(0, 10);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function resolvePeriod(v) {
  if (v.all) return { label: 'All time' };
  if (v.year) {
    if (!/^\d{4}$/.test(v.year)) throw new Error('--year expects four digits, e.g. --year 2026');
    return { label: v.year, since: `${v.year}-01-01`, until: `${v.year}-12-31` };
  }
  for (const k of ['since', 'until']) if (v[k] && !DATE.test(v[k])) throw new Error(`--${k} expects YYYY-MM-DD`);
  const until = v.until || iso(new Date());
  const since = v.since || iso(new Date(Date.parse(`${until}T00:00:00Z`) - 364 * 86400000));
  const label = v.since || v.until ? `${since} → ${until}` : 'The last 12 months';
  return { label, since, until };
}

function openFile(file) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open';
  spawn(cmd, [file], { stdio: 'ignore', detached: true }).unref();
}

async function main() {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      year: { type: 'string' }, since: { type: 'string' }, until: { type: 'string' }, all: { type: 'boolean' },
      out: { type: 'string' }, card: { type: 'string' }, json: { type: 'boolean' }, 'include-bots': { type: 'boolean' },
      open: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
    },
  });
  if (v.help) return void process.stdout.write(HELP);
  if (v.version) {
    const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
    return void console.log(pkg.version);
  }

  const period = resolvePeriod(v);
  const log = (m) => !v.json && console.error(m);
  const repo = await openRepo(positionals[0] || '.', { log });
  try {
    // git's --until is exclusive of the day itself unless we push it to the end of that day.
    const commits = await readCommits(repo.dir, {
      since: period.since && `${period.since}T00:00:00`,
      until: period.until && `${period.until}T23:59:59`,
    });
    const stats = computeStats(commits, { repo: repo.name, period, includeBots: v['include-bots'] });
    if (!stats) throw new Error(`No commits found for ${repo.name} in "${period.label}". Try --all or another --year.`);

    if (v.json) return void process.stdout.write(`${JSON.stringify(stats, null, 2)}\n`);

    const slug = repo.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
    const out = path.resolve(v.out || `shipstory-${slug}.html`);
    await writeFile(out, renderHtml(stats));
    if (v.card) await writeFile(path.resolve(v.card), renderCard(stats));
    const t = stats.totals;
    log(`\n  ${stats.repo} · ${period.label}`);
    log(`  ${t.commits} commits · ${t.authors} contributors · +${t.added} / -${t.deleted} lines`);
    log(`  Personality: ${stats.archetype.title}\n`);
    log(`  Story written to ${out}${v.card ? `\n  Card written to ${path.resolve(v.card)}` : ''}`);
    if (v.open) openFile(out);
  } finally {
    await repo.cleanup();
  }
}

main().catch((e) => {
  console.error(`shipstory: ${e.message}`);
  process.exit(1);
});
