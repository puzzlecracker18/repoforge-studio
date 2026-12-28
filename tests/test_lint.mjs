import assert from 'node:assert/strict';
import test from 'node:test';
import { lintPack } from '../src/lint.js';
import { generateStarterPack } from '../src/templates.js';

test('clean starter pack passes with zero errors and zero warnings', () => {
  const state = {
    repo: 'puzzlecracker18/clean-tool',
    tagline: 'Validates configuration files against a JSON schema.',
    stack: 'node',
    license: 'MIT',
    copyrightHolder: 'ROHIT SHARMA',
    installCmd: 'npm install',
    runCmd: 'npm test',
    features: 'Schema check: Fails fast on missing required keys.',
    include: {
      headerSvg: true,
      gitignore: true,
      license: true,
      ci: true,
    },
  };
  const pack = generateStarterPack(state);
  const report = lintPack(state, pack.files);
  assert.equal(report.ok, true);
  assert.equal(report.errors, 0);
  assert.equal(report.warnings, 0);
});

test('linter flags slop phrases, placeholders, license mismatch, and missing bench env', () => {
  const state = {
    repo: 'your-username/demo',
    tagline: 'A seamless, game-changing tool that elevates workflows. TODO finish.',
    stack: 'node',
    license: 'MIT',
    installCmd: '',
    benchRows: [
      { label: 'a', value: '2', primary: true },
      { label: 'b', value: '10', primary: false },
    ],
    benchEnv: '',
    include: {
      gitignore: false,
      license: false,
      ci: false,
    },
  };
  const files = [
    {
      path: 'demo-starter/README.md',
      relPath: 'README.md',
      content: `# your-username/demo\n\nA seamless, game-changing tool. TODO\nReleased under the MIT License.\n`,
    },
  ];
  const report = lintPack(state, files);
  assert.equal(report.ok, false);
  const rules = new Set(report.findings.map(f => f.rule));
  assert.ok(rules.has('placeholder'));
  assert.ok(rules.has('slop-word'));
  assert.ok(rules.has('license-mismatch'));
  assert.ok(rules.has('bench-env'));
  assert.ok(rules.has('missing-install'));
  assert.ok(rules.has('missing-gitignore'));
});
