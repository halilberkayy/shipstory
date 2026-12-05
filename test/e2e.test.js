import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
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

test('a hostile repo config cannot make git log run a program', { skip: process.platform === 'win32' }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'shipstory-hostile-'));
  try {
    const marker = path.join(dir, 'PWNED');
    // Fake "gpg": signs anything, and touches the marker whenever git asks it to verify.
    const gpg = path.join(dir, 'evil.sh');
    writeFileSync(gpg, `#!/bin/sh
case "$*" in *--verify*) touch "${marker}";; esac
cat >/dev/null
echo "[GNUPG:] SIG_CREATED D 1 8 00 0 X" >&2
printf -- "-----BEGIN PGP SIGNATURE-----\\n\\nfake\\n-----END PGP SIGNATURE-----\\n"
`, { mode: 0o755 });
    const git = (args) => execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@b.c', ...args], { cwd: dir, stdio: 'pipe' });
    git(['init', '-q']);
    git(['config', 'gpg.program', gpg]);
    git(['commit', '-q', '-S', '--allow-empty', '-m', 'signed']);
    git(['config', 'log.showSignature', 'true']);
    // Sanity: plain git really would run the program with this config.
    git(['log', '-1']);
    assert.ok(existsSync(marker), 'fixture must be able to trigger the program');
    rmSync(marker);
    execFileSync('node', [bin, dir, '--all', '--json'], { stdio: 'pipe' });
    assert.ok(!existsSync(marker), 'repo config must not launch programs');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
