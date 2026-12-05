import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const bin = path.resolve(import.meta.dirname, '../bin/shipstory.js');

test('end to end on a throwaway repo, including hostile commit messages', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'shipstory-e2e-'));
  try {
    const git = (args, env = {}) => execFileSync('git', args, { cwd: dir, env: { ...process.env, ...env } });
    git(['init', '-q', '-b', 'main']);
    const days = ['2026-02-01T10:00:00+00:00', '2026-02-02T23:30:00+00:00', '2026-02-03T11:00:00+00:00'];
    days.forEach((d, i) => {
      writeFileSync(path.join(dir, `f${i}.js`), 'x\n'.repeat(i + 1));
      git(['add', '.']);
      const env = { GIT_AUTHOR_DATE: d, GIT_COMMITTER_DATE: d, GIT_AUTHOR_NAME: 'Ada', GIT_AUTHOR_EMAIL: 'ada@x.dev', GIT_COMMITTER_NAME: 'Ada', GIT_COMMITTER_EMAIL: 'ada@x.dev' };
      git(['commit', '-q', '-m', i === 2 ? '</script><img src=x onerror=alert(1)> fix' : `feat: step ${i}`], env);
    });

    const json = JSON.parse(execFileSync('node', [bin, dir, '--year', '2026', '--json'], { encoding: 'utf8' }));
    assert.equal(json.totals.commits, 3);
    assert.equal(json.streak.length, 3);
    assert.equal(json.totals.added, 6);

    const out = path.join(dir, 'story.html');
    execFileSync('node', [bin, dir, '--year', '2026', '--out', out, '--card', path.join(dir, 'card.svg')], { stdio: 'pipe' });
    const html = readFileSync(out, 'utf8');
    assert.ok(!html.includes('</script><img'), 'commit message must not break out of the data script');
    assert.ok(html.includes('\\u003c/script>'));
    assert.match(readFileSync(path.join(dir, 'card.svg'), 'utf8'), /^<svg/);

    assert.throws(() => execFileSync('node', [bin, dir, '--year', '1999'], { stdio: 'pipe' }), /No commits/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
