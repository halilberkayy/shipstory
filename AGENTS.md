<!-- groundfile:start hash=0571b6108543 -->
# shipstory

A Wrapped-style year in review for any git or GitHub repository. Shipstory turns commit history into a tappable story of commits, streaks, hotspots, top contributors and a repo personality, then hands you a share card. Website and live demo: halilberkayy.github.io/shipstory.

## Stack

- Languages: JavaScript (100%)
- Runtime and frameworks: Node.js
- Package manager: npm. Use it for every install; do not mix package managers.

## Commands

Run these from the repository root.

| Task | Command |
| --- | --- |
| Install dependencies | `npm install` |
| Run tests | `npm test` |

Before you call a change done, run `npm test` and make sure it passes.

## Project layout

- `.github/`: CI workflows and GitHub config (6 files).
- `assets/`: images, fonts and other assets (1 file).
- `bin/` (1 file).
- `docs/`: documentation (19 files).
- `src/`: source code (4 files).
- `test/`: tests (2 files).

## Conventions

- ES modules (`"type": "module"`)
- Node.js >=22
- Keep `CHANGELOG.md` updated for user-facing changes
- Match the style of the surrounding code before introducing a new pattern.

## Tests

- 2 test files, following `*.test.js`.
- Add or update tests next to the code you change, using the same pattern.

## CI

- GitHub Actions (`.github/workflows/ci.yml`).
- CI runs: `npm test`. Run the same locally before pushing.

## Git

- Default branch: `main`. Work on a branch; do not push to it directly unless asked.
<!-- groundfile:end -->

## Notes for agents

<!-- Write what only a human knows here: gotchas, decisions, owners, things that look wrong but are on purpose.
     Groundfile never touches text outside its markers. -->
