<picture>
  <source media="(prefers-color-scheme: light)" srcset="./assets/header-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="./assets/header-dark.svg">
  <img alt="puzzlecracker18/repoforge-studio" src="./assets/header-dark.svg" width="100%">
</picture>

# puzzlecracker18/repoforge-studio

Zero-dependency browser generator for ready-to-push GitHub starter packs (`.zip`), paired dark/light SVGs, stack-matched CI, and deterministic README linting.

Live app: **https://puzzlecracker18.github.io/repoforge-studio/**

## What it does

| Capability | Detail |
| --- | --- |
| Real `.zip` export | Pure-JS CRC-32 STORE archive writer (`src/zip.js`) builds an unzip-ready `<repo>-starter/` folder in the browser with zero CDN libraries. |
| Optional GitHub import | Fetches public repository metadata via the GitHub REST API and detects stack files (`package.json`, `pyproject.toml`, `CMakeLists.txt`, `Cargo.toml`, `go.mod`). Works offline without it. |
| Paired dark/light SVGs | Emits minimal header, terminal session, and optional benchmark vector assets switched automatically with `<picture>` and `prefers-color-scheme`. |
| Stack-matched starter files | Generates `README.md`, `.gitignore`, `LICENSE` (`MIT`, `ISC`, or SPDX stubs for `Apache-2.0`/`GPL-3.0`), GitHub Actions CI, YAML issue/PR templates, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, and `SETUP.md`. |
| Slop lint | Deterministic rule-based audit (`src/lint.js`) flags AI filler phrases, unresolved placeholders, license/badge mismatches, and benchmark claims lacking environment context. |

## Quickstart

Serve the repository root locally (ES modules require HTTP rather than `file://`):

```sh
python -m http.server 8000
node --test tests/*.mjs
```

<picture>
  <source media="(prefers-color-scheme: light)" srcset="./assets/terminal-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="./assets/terminal-dark.svg">
  <img alt="repoforge-studio CLI checks" src="./assets/terminal-dark.svg" width="100%">
</picture>

## Benchmarks

Measured locally on **2026-12-28** via `node scripts/bench.mjs` (`Node v24.18.1`, `Windows_NT 10.0.26300 x64`, `Intel(R) Core(TM) 7 240H`, `1,000` timed runs after `50` warmup runs). Reproduce with `node scripts/bench.mjs`.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="./assets/benchmark-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="./assets/benchmark-dark.svg">
  <img alt="repoforge-studio pipeline latency benchmarks" src="./assets/benchmark-dark.svg" width="100%">
</picture>

### Measured pipeline timings

| Operation | Median | P95 | Min |
| --- | ---: | ---: | ---: |
| `generateStarterPack` (15 files) | 0.0714 ms | 0.1661 ms | 0.0568 ms |
| `buildZip` (15 files, 15,834 B archive) | 0.2824 ms | 0.4135 ms | 0.1457 ms |
| `lintPack` (README + policy checks) | 0.0330 ms | 0.0396 ms | 0.0190 ms |

### Measured footprint

| Artifact | Size | External runtime deps |
| --- | ---: | ---: |
| Previous single-file `HEAD:index.html` | 135,028 B | Tailwind CDN + Google Fonts |
| New app total (8 files: `index.html`, `styles.css`, `src/*.js`) | 93,625 B | 0 |
| Generated `assets/header-dark.svg` | 1,732 B | 0 |
| Generated `assets/terminal-dark.svg` | 1,525 B | 0 |
| Generated 15-file starter `.zip` | 15,834 B | 0 |

## Repository layout

```text
repoforge-studio/
├── index.html                  # Semantic drafting-table UI shell
├── styles.css                  # Dark/light tokens and responsive layout
├── src/
│   ├── app.js                  # Workbench state, preview, GitHub REST import
│   ├── zip.js                  # Pure-JS CRC-32 + STORE ZIP encoder
│   ├── templates.js            # Stack-matched starter file templates
│   ├── svgs.js                 # Paired dark/light SVG builders
│   ├── lint.js                 # Deterministic anti-slop & integrity linter
│   └── escape.js               # Safe XML/HTML/Markdown escaping helpers
├── scripts/bench.mjs           # Reproducible local benchmark script
├── tests/                      # 12 unit tests + Python zipfile CRC round-trip
├── assets/                     # Dogfooded dark/light SVGs for this README
└── .github/workflows/ci.yml    # Runs tests and benchmark on push/PR
```

## Checks

```sh
node --test tests/*.mjs
node scripts/bench.mjs
```

Current test run (`2026-12-28`, `Node v24.18.1` + Python `zipfile` round-trip): `12 passed, 0 failed` in `780.1 ms`.

## License

MIT License. See [LICENSE](./LICENSE).
