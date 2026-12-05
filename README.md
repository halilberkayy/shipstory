# Shipstory

Your repo had a year. Shipstory tells it like a story you can tap through: commits, streaks, the files that never got a rest, the hour your team actually codes, and the personality hiding in your git log. Then it hands you a card to share.

![Four Shipstory slides generated from honojs/hono's 2025 history](docs/slides.png)

One command, one HTML file, no account, no API token, no server. Everything is computed locally from `git log`.

## Try it

```sh
# any public GitHub repo
npx github:halilberkayy/shipstory honojs/hono --year 2025 --open

# the repo you are in, last 12 months
npx github:halilberkayy/shipstory . --open
```

You get `shipstory-<repo>.html`, a single self-contained file. Open it, tap the right side (or press →) to move forward, and grab the share card on the last slide as PNG or SVG.

<img src="docs/card-example.svg" alt="Share card for honojs/hono in 2025" width="600">

## What's in the story

| Slide | Where it comes from |
| --- | --- |
| Commits landed, per week, active days | non-merge commits in the period |
| Lines added and deleted | `--numstat`, lockfiles and `dist/`, `build/`, `vendor/` skipped |
| Calendar of every day with a commit | busiest day and month included |
| The rhythm: peak weekday and hour | the author's own local time, from the commit's timezone offset |
| Longest streak | consecutive days with at least one commit |
| Who shipped it | top contributors, `.mailmap` respected, bots filtered |
| Hotspots | files changed in the most commits |
| Languages | share of changed lines by file type |
| What the commit messages kept saying | most frequent words, Conventional Commit types |
| Biggest single commit | most lines changed in one go |
| Personality | Night Owls, Weekend Warriors, Bug Hunters, Demolition Crew, Feature Factory, Marathon Runners or Steady Shippers, with the number that earned it |

## Options

```
npx github:halilberkayy/shipstory [repo] [options]

  repo              a local folder (default: .), owner/name, or any git URL

  --year <yyyy>     one calendar year
  --since <date>    start date, YYYY-MM-DD (default: 12 months ago)
  --until <date>    end date, YYYY-MM-DD (default: today)
  --all             the whole history
  --out <file>      output HTML (default: shipstory-<repo>.html)
  --card <file>     also write the share card as SVG
  --json            print the stats as JSON instead
  --include-bots    keep dependabot, renovate and other bot commits
  --open            open the result in your browser
```

`--json` gives you the raw numbers if you want to build your own visuals, post a summary from CI, or diff two years.

## Privacy

Remote repos are cloned into a temporary folder and deleted afterwards. Email addresses are used only to merge identities and never written to the output. The HTML loads one web font from Google Fonts; everything else is inline.

## Requirements

Node.js 22 or newer and `git` on your PATH. No dependencies.

## Development

```sh
git clone https://github.com/halilberkayy/shipstory && cd shipstory
npm test
node bin/shipstory.js . --all --open
```

## License

MIT
