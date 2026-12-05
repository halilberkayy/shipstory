import { spawn } from 'node:child_process';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const RS = '\x1e';
const US = '\x1f';

// Repo-level git config can name programs to run; switch the ones a read can trigger off.
const SAFE_GIT = ['-c', 'core.fsmonitor=false', '-c', 'log.showSignature=false', '-c', 'gpg.program=false', '-c', 'gpg.ssh.program=false', '-c', 'gpg.x509.program=false', '--no-pager'];

export function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, cmd === 'git' ? [...SAFE_GIT, ...args] : args, { ...opts, stdio: ['ignore', 'pipe', 'pipe'] });
    const out = [];
    const err = [];
    child.stdout.on('data', (c) => out.push(c));
    child.stderr.on('data', (c) => err.push(c));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve(Buffer.concat(out).toString('utf8'));
      else reject(new Error(`${cmd} ${args.join(' ')} failed (${code}): ${Buffer.concat(err).toString('utf8').trim()}`));
    });
  });
}

/**
 * Turns "owner/repo", "https://github.com/owner/repo(.git)" or any git URL into a clone URL.
 * Returns null when the input looks like a local path.
 */
export function toRemoteUrl(input) {
  if (/^(https?:\/\/|git@|ssh:\/\/)/.test(input)) {
    const gh = input.match(/^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/.*)?$/);
    return gh ? `https://github.com/${gh[1]}/${gh[2]}.git` : input;
  }
  if (/^[\w.-]+\/[\w.-]+$/.test(input) && !input.startsWith('.')) return `https://github.com/${input}.git`;
  return null;
}

export function repoNameFrom(input) {
  const cleaned = input.replace(/\.git$/, '').replace(/\/+$/, '');
  const gh = cleaned.match(/github\.com[/:]([\w.-]+\/[\w.-]+)/);
  if (gh) return gh[1];
  if (/^[\w.-]+\/[\w.-]+$/.test(cleaned) && !cleaned.startsWith('.')) return cleaned;
  return path.basename(path.resolve(cleaned));
}

async function isDir(p) {
  try {
    return (await stat(p)).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Resolves the input to a local git directory. Remote repos are cloned bare into a temp dir;
 * the returned cleanup() removes it.
 */
export async function openRepo(input, { log = () => {} } = {}) {
  if (await isDir(input)) {
    const top = (await run('git', ['-C', input, 'rev-parse', '--show-toplevel'])).trim();
    return { dir: top, name: repoNameFrom(top), cleanup: async () => {} };
  }
  const url = toRemoteUrl(input);
  if (!url) throw new Error(`"${input}" is neither a local folder nor a repository URL.`);
  const dir = await mkdtemp(path.join(tmpdir(), 'shipstory-'));
  log(`Cloning ${url} (bare clone, this can take a moment for big repos)...`);
  try {
    await run('git', ['clone', '--bare', '--single-branch', '--quiet', url, dir]);
  } catch (e) {
    await rm(dir, { recursive: true, force: true });
    throw e;
  }
  return { dir, name: repoNameFrom(input), cleanup: () => rm(dir, { recursive: true, force: true }) };
}

/** Normalizes numstat rename notation ("a => b", "src/{old => new}/f.js") to the new path. */
export function normalizePath(p) {
  if (!p.includes(' => ')) return p;
  const brace = p.match(/^(.*)\{(.*) => (.*)\}(.*)$/);
  if (brace) return (brace[1] + brace[3] + brace[4]).replace(/\/\//g, '/');
  return p.split(' => ')[1];
}

/** Parses `git log --numstat` output produced with the format used in readCommits(). */
export function parseLog(raw) {
  const commits = [];
  for (const chunk of raw.split(RS)) {
    if (!chunk.trim()) continue;
    const [header, ...rest] = chunk.split('\n');
    const [hash, name, email, date, subject = ''] = header.split(US);
    if (!hash || !date) continue;
    const files = [];
    for (const line of rest) {
      const m = line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/);
      if (!m) continue;
      files.push({
        path: normalizePath(m[3]),
        added: m[1] === '-' ? 0 : Number(m[1]),
        deleted: m[2] === '-' ? 0 : Number(m[2]),
        binary: m[1] === '-',
      });
    }
    commits.push({ hash, name, email, date, subject, files });
  }
  return commits;
}

export async function readCommits(dir, { since, until } = {}) {
  const args = [
    '-C', dir, 'log', 'HEAD', '--no-merges', '--use-mailmap', '--no-renames', '--no-show-signature', '--no-ext-diff', '--no-textconv',
    `--pretty=format:${RS}%H${US}%aN${US}%aE${US}%aI${US}%s`, '--numstat',
  ];
  if (since) args.push(`--since=${since}`);
  if (until) args.push(`--until=${until}`);
  return parseLog(await run('git', args));
}
