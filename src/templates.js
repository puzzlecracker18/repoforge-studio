// Stack-matched starter-pack template builder for RepoForge.
// Every file is derived strictly from user inputs; no fake stats or disclaimers.

import { escMdCell, parseRepoSlug, sanitizeFolderName } from './escape.js';
import { buildHeaderSvg, buildTerminalSvg, buildBenchmarkSvg } from './svgs.js';

export const STACKS = {
  node: {
    label: 'Node.js / TypeScript',
    installDefault: 'npm install',
    runDefault: 'npm test',
    gitignore: `node_modules/
dist/
build/
coverage/
.env
.env.*
!.env.example
*.log
.DS_Store
Thumbs.db
`,
    ci: branch => `name: CI

on:
  push:
    branches: ["${branch}"]
  pull_request:
    branches: ["${branch}"]

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
          cache: "npm"
      - run: npm ci
      - run: npm test
`,
  },
  python: {
    label: 'Python',
    installDefault: 'pip install -r requirements.txt',
    runDefault: 'python -m pytest',
    gitignore: `__pycache__/
*.py[cod]
.venv/
venv/
dist/
build/
*.egg-info/
.pytest_cache/
.mypy_cache/
.ruff_cache/
.env
.env.*
!.env.example
.DS_Store
Thumbs.db
`,
    ci: branch => `name: CI

on:
  push:
    branches: ["${branch}"]
  pull_request:
    branches: ["${branch}"]

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - run: python -m pip install --upgrade pip
      - run: if [ -f requirements.txt ]; then pip install -r requirements.txt; fi
      - run: python -m unittest discover -v
`,
  },
  cpp: {
    label: 'C / C++',
    installDefault: 'cmake -B build && cmake --build build',
    runDefault: 'ctest --test-dir build --output-on-failure',
    gitignore: `build/
cmake-build-*/
out/
*.o
*.obj
*.a
*.lib
*.so
*.dylib
*.dll
*.exe
.cache/
compile_commands.json
.env
.DS_Store
Thumbs.db
`,
    ci: branch => `name: CI

on:
  push:
    branches: ["${branch}"]
  pull_request:
    branches: ["${branch}"]

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: cmake -B build -DCMAKE_BUILD_TYPE=Release
      - run: cmake --build build --parallel
      - run: ctest --test-dir build --output-on-failure
`,
  },
  rust: {
    label: 'Rust',
    installDefault: 'cargo build --release',
    runDefault: 'cargo test',
    gitignore: `target/
Cargo.lock
.env
.env.*
!.env.example
.DS_Store
Thumbs.db
`,
    ci: branch => `name: CI

on:
  push:
    branches: ["${branch}"]
  pull_request:
    branches: ["${branch}"]

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
        with:
          components: clippy, rustfmt
      - run: cargo fmt --check
      - run: cargo clippy --all-targets -- -D warnings
      - run: cargo test
`,
  },
  go: {
    label: 'Go',
    installDefault: 'go build ./...',
    runDefault: 'go test -race ./...',
    gitignore: `bin/
dist/
*.test
*.out
coverage.txt
vendor/
.env
.DS_Store
Thumbs.db
`,
    ci: branch => `name: CI

on:
  push:
    branches: ["${branch}"]
  pull_request:
    branches: ["${branch}"]

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-go@v5
        with:
          go-version: "1.23"
      - run: go vet ./...
      - run: go test -race ./...
`,
  },
  static: {
    label: 'Static Web',
    installDefault: 'python -m http.server 8000',
    runDefault: 'node --test tests/*.mjs',
    gitignore: `node_modules/
dist/
.env
.env.*
!.env.example
*.log
.DS_Store
Thumbs.db
`,
    ci: branch => `name: CI

on:
  push:
    branches: ["${branch}"]
  pull_request:
    branches: ["${branch}"]

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
      - run: if ls tests/*.mjs >/dev/null 2>&1; then node --test tests/*.mjs; else echo "Add tests/*.mjs to verify this project."; fi
`,
  },
};

export const LICENSE_META = {
  none: { label: 'None (all rights reserved)', spdx: '' },
  MIT: { label: 'MIT License', spdx: 'MIT' },
  ISC: { label: 'ISC License', spdx: 'ISC' },
  'Apache-2.0': { label: 'Apache 2.0 (SPDX header + link)', spdx: 'Apache-2.0' },
  'GPL-3.0': { label: 'GPL 3.0 (SPDX header + link)', spdx: 'GPL-3.0-only' },
};

function buildLicenseText(licenseKey, owner, year) {
  const holder = owner || 'Copyright Holder';
  if (licenseKey === 'MIT') {
    return `MIT License

Copyright (c) ${year} ${holder}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
  }
  if (licenseKey === 'ISC') {
    return `ISC License

Copyright (c) ${year} ${holder}

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
`;
  }
  if (licenseKey === 'Apache-2.0') {
    return `SPDX-License-Identifier: Apache-2.0
Copyright ${year} ${holder}

Licensed under the Apache License, Version 2.0 (the "License").
Replace this stub with the complete canonical license text before publishing:
https://www.apache.org/licenses/LICENSE-2.0.txt
`;
  }
  if (licenseKey === 'GPL-3.0') {
    return `SPDX-License-Identifier: GPL-3.0-only
Copyright (C) ${year} ${holder}

This program is licensed under the GNU General Public License v3.0.
Replace this stub with the complete canonical license text before publishing:
https://www.gnu.org/licenses/gpl-3.0.txt
`;
  }
  return '';
}

export function parseFeatureRows(raw) {
  return String(raw ?? '')
    .split(/\r?\n/)
    .map(line => line.replace(/^\s*[-*]\s+/, '').trim())
    .filter(Boolean)
    .map(line => {
      const colonIdx = line.indexOf(':');
      if (colonIdx > 0 && colonIdx < 64) {
        return {
          capability: line.slice(0, colonIdx).replace(/\*\*/g, '').trim(),
          detail: line.slice(colonIdx + 1).trim(),
        };
      }
      return { capability: '', detail: line };
    });
}

function buildFeaturesMarkdown(rows) {
  if (!rows.length) return '';
  const hasPairs = rows.some(r => r.capability);
  if (hasPairs) {
    const body = rows
      .map(r => `| ${escMdCell(r.capability || 'Detail')} | ${escMdCell(r.detail)} |`)
      .join('\n');
    return `## What it does\n\n| Capability | Detail |\n| --- | --- |\n${body}\n`;
  }
  return `## What it does\n\n${rows.map(r => `- ${r.detail}`).join('\n')}\n`;
}

function buildReadme(state, opts) {
  const { name, slug } = parseRepoSlug(state.repo);
  const title = slug || name || 'project';
  const tagline = String(state.tagline ?? '').trim();
  const stack = STACKS[state.stack] || STACKS.static;
  const rows = parseFeatureRows(state.features);
  const parts = [];

  if (opts.headerSvg) {
    parts.push(`<picture>
  <source media="(prefers-color-scheme: light)" srcset="./assets/header-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="./assets/header-dark.svg">
  <img alt="${title}" src="./assets/header-dark.svg" width="100%">
</picture>`);
  }

  parts.push(`# ${title}`);
  if (tagline) parts.push(tagline);

  const featuresMd = buildFeaturesMarkdown(rows);
  if (featuresMd) parts.push(featuresMd.trimEnd());

  const cmdLines = [state.installCmd, state.runCmd]
    .map(c => String(c ?? '').trim())
    .filter(Boolean);
  if (cmdLines.length) {
    parts.push(`## Quickstart\n\n\`\`\`sh\n${cmdLines.join('\n')}\n\`\`\``);
  }

  if (opts.terminalSvg) {
    parts.push(`## Usage\n\n<picture>
  <source media="(prefers-color-scheme: light)" srcset="./assets/terminal-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="./assets/terminal-dark.svg">
  <img alt="${title} usage session" src="./assets/terminal-dark.svg" width="100%">
</picture>`);
  }

  if (opts.benchSvg) {
    const validBench = (state.benchRows || []).filter(
      r => r && r.label && String(r.value).trim() !== '' && Number.isFinite(Number(r.value))
    );
    const unit = String(state.benchUnit ?? '').trim();
    const env = String(state.benchEnv ?? '').trim();
    const benchTable = validBench
      .map(r => `| ${escMdCell(r.label)} | ${escMdCell(`${r.value}${unit ? ' ' + unit : ''}`)} |`)
      .join('\n');
    const envLine = env ? `\nEnvironment: ${env}\n` : '';
    parts.push(`## Benchmarks\n${envLine}\n<picture>
  <source media="(prefers-color-scheme: light)" srcset="./assets/benchmark-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="./assets/benchmark-dark.svg">
  <img alt="${title} benchmark results" src="./assets/benchmark-dark.svg" width="100%">
</picture>\n\n| Target | Result |\n| --- | ---: |\n${benchTable}`);
  }

  const contribLinks = [];
  if (opts.contributing) contribLinks.push('See [CONTRIBUTING.md](./CONTRIBUTING.md) for development and pull request guidelines.');
  if (opts.security) contribLinks.push('Report vulnerabilities privately as described in [SECURITY.md](./SECURITY.md).');
  if (opts.coc) contribLinks.push('Participation is governed by [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).');
  if (contribLinks.length) {
    parts.push(`## Contributing\n\n${contribLinks.join(' ')}`);
  }

  if (state.license && state.license !== 'none' && opts.license) {
    const meta = LICENSE_META[state.license];
    parts.push(`## License\n\n${meta ? meta.label : state.license}. See [LICENSE](./LICENSE).`);
  }

  // Silence unused stack warning while keeping stack validation strict
  void stack;

  return parts.join('\n\n') + '\n';
}

function buildContributing(state) {
  const { name } = parseRepoSlug(state.repo);
  const install = String(state.installCmd ?? '').trim() || '# install dependencies';
  const run = String(state.runCmd ?? '').trim() || '# run tests';
  return `# Contributing to ${name || 'this project'}

Thanks for taking the time to improve this project.

## Local workflow

1. Fork the repository and create a branch from \`${state.branch || 'main'}\`.
2. Install dependencies:
   \`\`\`sh
   ${install}
   \`\`\`
3. Run checks before opening a pull request:
   \`\`\`sh
   ${run}
   \`\`\`

## Pull request guidelines

- Keep changes focused on one problem.
- Add or update tests for behavior changes.
- Explain why the change is needed and include command output when relevant.
`;
}

function buildSecurity(state) {
  const { owner, name } = parseRepoSlug(state.repo);
  const contact = String(state.securityEmail ?? '').trim();
  const channel = contact
    ? `Send a report to \`${contact}\``
    : owner && name
      ? `Open a private security advisory at https://github.com/${owner}/${name}/security/advisories/new`
      : 'Use GitHub private vulnerability reporting on this repository';
  return `# Security Policy

## Reporting a vulnerability

Do not open a public issue for security reports.

${channel} with:
- A concise description of the issue and affected files
- Steps or a minimal input to reproduce it
- Any suggested fix or mitigation

You can expect an acknowledgment once the report is reviewed.
`;
}

function buildCodeOfConduct() {
  return `# Code of Conduct

This repository aims to remain direct, technical, and respectful.

- Critique code, designs, and arguments, not people.
- Stay constructive in issues, reviews, and discussions.
- Respect maintainers' scope decisions and time.
- Never post private credentials, personal data, or harassment.
- Repeated violations may result in restricted access to repository discussions.
`;
}

function buildBugTemplate() {
  return `name: Bug report
description: Report reproducible unexpected behavior
labels: ["bug"]
body:
  - type: textarea
    id: summary
    attributes:
      label: What happened
      description: Describe the actual behavior versus what you expected.
    validations:
      required: true
  - type: textarea
    id: repro
    attributes:
      label: Steps to reproduce
      description: Minimal commands, inputs, or code to reproduce the issue.
    validations:
      required: true
  - type: input
    id: env
    attributes:
      label: Environment
      placeholder: OS, runtime version, commit SHA
    validations:
      required: true
`;
}

function buildFeatureTemplate() {
  return `name: Feature request
description: Propose a focused improvement
labels: ["enhancement"]
body:
  - type: textarea
    id: problem
    attributes:
      label: Problem
      description: What specific task is difficult or impossible right now?
    validations:
      required: true
  - type: textarea
    id: proposal
    attributes:
      label: Proposed behavior
      description: Describe the smallest change that solves it.
    validations:
      required: true
`;
}

function buildPrTemplate() {
  return `## Summary

What changed and why?

## Verification

Commands run and observed output:

\`\`\`sh
# paste test command and result
\`\`\`

## Checklist

- [ ] Change is scoped to a single concern
- [ ] Tests or checks pass locally
- [ ] Documentation updated if behavior changed
`;
}

function buildSetupGuide(state, folderName, fileList) {
  const { slug, owner, name } = parseRepoSlug(state.repo);
  const remote = owner && name
    ? `https://github.com/${owner}/${name}.git`
    : 'https://github.com/<owner>/<repo>.git';
  const branch = state.branch || 'main';
  const tree = fileList.map(f => `- \`${f.path.slice(folderName.length + 1)}\``).join('\n');
  return `# Publishing ${slug || folderName}

Unzip this folder into your repository root (or initialize a new repository inside \`${folderName}/\`).

## Included files

${tree}

## First push

\`\`\`sh
git init -b ${branch}
git add .
git commit -m "chore: add repository starter files"
git remote add origin ${remote}
git push -u origin ${branch}
\`\`\`

Before pushing, review \`LICENSE\`, \`SECURITY.md\`, and \`.github/workflows/ci.yml\` to make sure every command and policy matches your real project.
`;
}

/**
 * Generate the complete starter pack file array.
 * Every entry path is prefixed by `<folder>/` so unzipping stays tidy.
 */
export function generateStarterPack(state) {
  const { owner, name } = parseRepoSlug(state.repo);
  const folder = sanitizeFolderName(name || 'project') + '-starter';
  const stack = STACKS[state.stack] || STACKS.static;
  const branch = String(state.branch ?? '').trim() || 'main';
  const year = String(state.year || new Date().getFullYear());
  const inc = state.include || {};

  const validBenchCount = (state.benchRows || []).filter(
    r => r && r.label && String(r.value).trim() !== '' && Number.isFinite(Number(r.value))
  ).length;

  const opts = {
    headerSvg: Boolean(inc.headerSvg),
    terminalSvg: Boolean(inc.terminalSvg),
    benchSvg: Boolean(inc.benchSvg) && validBenchCount >= 2,
    gitignore: Boolean(inc.gitignore),
    license: Boolean(inc.license) && state.license && state.license !== 'none',
    ci: Boolean(inc.ci),
    templates: Boolean(inc.templates),
    contributing: Boolean(inc.contributing),
    security: Boolean(inc.security),
    coc: Boolean(inc.coc),
    setup: Boolean(inc.setup),
  };

  const files = [];
  const add = (relPath, content) => {
    files.push({ path: `${folder}/${relPath}`, relPath, content });
  };

  add('README.md', buildReadme(state, opts));

  if (opts.headerSvg) {
    const svgInput = {
      repo: state.repo,
      tagline: state.tagline,
      stackLabel: stack.label,
      license: opts.license ? state.license : '',
      accent: state.accent,
    };
    add('assets/header-dark.svg', buildHeaderSvg({ ...svgInput, theme: 'dark' }));
    add('assets/header-light.svg', buildHeaderSvg({ ...svgInput, theme: 'light' }));
  }

  if (opts.terminalSvg) {
    const termInput = {
      title: `${name || 'shell'}`,
      linesRaw: state.terminalLines,
      accent: state.accent,
    };
    add('assets/terminal-dark.svg', buildTerminalSvg({ ...termInput, theme: 'dark' }));
    add('assets/terminal-light.svg', buildTerminalSvg({ ...termInput, theme: 'light' }));
  }

  if (opts.benchSvg) {
    const benchInput = {
      title: state.benchTitle,
      unit: state.benchUnit,
      env: state.benchEnv,
      rows: state.benchRows,
      direction: state.benchDirection,
      accent: state.accent,
    };
    add('assets/benchmark-dark.svg', buildBenchmarkSvg({ ...benchInput, theme: 'dark' }));
    add('assets/benchmark-light.svg', buildBenchmarkSvg({ ...benchInput, theme: 'light' }));
  }

  if (opts.gitignore) {
    add('.gitignore', stack.gitignore);
  }

  if (opts.license) {
    const text = buildLicenseText(state.license, state.copyrightHolder || owner, year);
    if (text) add('LICENSE', text);
  }

  if (opts.ci) {
    add('.github/workflows/ci.yml', stack.ci(branch));
  }

  if (opts.templates) {
    add('.github/ISSUE_TEMPLATE/bug_report.yml', buildBugTemplate());
    add('.github/ISSUE_TEMPLATE/feature_request.yml', buildFeatureTemplate());
    add('.github/pull_request_template.md', buildPrTemplate());
  }

  if (opts.contributing) {
    add('CONTRIBUTING.md', buildContributing(state));
  }

  if (opts.security) {
    add('SECURITY.md', buildSecurity(state));
  }

  if (opts.coc) {
    add('CODE_OF_CONDUCT.md', buildCodeOfConduct());
  }

  if (opts.setup) {
    add('SETUP.md', buildSetupGuide(state, folder, files));
  }

  return { folder, files };
}
