import assert from 'node:assert/strict';
import test from 'node:test';
import { parseRepoSlug, escMdCell } from '../src/escape.js';
import { STACKS, generateStarterPack, parseFeatureRows } from '../src/templates.js';

test('parseRepoSlug handles owner/repo and full GitHub URLs', () => {
  assert.deepEqual(parseRepoSlug('puzzlecracker18/repoforge-studio'), {
    owner: 'puzzlecracker18',
    name: 'repoforge-studio',
    slug: 'puzzlecracker18/repoforge-studio',
  });
  assert.deepEqual(parseRepoSlug('https://github.com/acme/tool.git'), {
    owner: 'acme',
    name: 'tool',
    slug: 'acme/tool',
  });
  assert.deepEqual(parseRepoSlug('https://github.com/acme/tool/tree/main'), {
    owner: 'acme',
    name: 'tool',
    slug: 'acme/tool',
  });
});

test('parseFeatureRows and escMdCell escape Markdown pipes safely', () => {
  const rows = parseFeatureRows('**Speed | clarity**: Saves time | reduces errors.\nPlain bullet');
  assert.deepEqual(rows, [
    { capability: 'Speed | clarity', detail: 'Saves time | reduces errors.' },
    { capability: '', detail: 'Plain bullet' },
  ]);
  assert.equal(escMdCell('a | b\nc'), 'a \\| b c');
});

test('generateStarterPack produces valid stack-specific files for all 6 stacks', () => {
  for (const stackKey of Object.keys(STACKS)) {
    const pack = generateStarterPack({
      repo: `acme/test-${stackKey}`,
      tagline: `Tests ${stackKey} output.`,
      stack: stackKey,
      branch: 'main',
      license: 'MIT',
      copyrightHolder: 'acme',
      accent: '#4c8bf5',
      installCmd: STACKS[stackKey].installDefault,
      runCmd: STACKS[stackKey].runDefault,
      features: 'Pack export: Produces a starter ZIP.',
      terminalLines: `$ ${STACKS[stackKey].runDefault}`,
      include: {
        headerSvg: true,
        terminalSvg: true,
        benchSvg: false,
        gitignore: true,
        license: true,
        ci: true,
        templates: true,
        contributing: true,
        security: true,
        coc: true,
        setup: true,
      },
    });
    const rels = new Set(pack.files.map(f => f.relPath));
    assert.ok(rels.has('README.md'));
    assert.ok(rels.has('.gitignore'));
    assert.ok(rels.has('LICENSE'));
    assert.ok(rels.has('.github/workflows/ci.yml'));
    assert.ok(rels.has('assets/header-dark.svg'));
    assert.ok(rels.has('assets/header-light.svg'));
    assert.ok(!rels.has('assets/benchmark-dark.svg'));

    const readme = pack.files.find(f => f.relPath === 'README.md').content;
    assert.ok(readme.includes('prefers-color-scheme: light'));
    assert.ok(readme.includes('prefers-color-scheme: dark'));
    assert.ok(!readme.includes('Template note:'));
  }
});

test('license file and README section omit when license is none', () => {
  const pack = generateStarterPack({
    repo: 'acme/private-tool',
    tagline: 'Internal utility.',
    stack: 'node',
    license: 'none',
    include: { license: true, gitignore: true },
  });
  assert.ok(!pack.files.some(f => f.relPath === 'LICENSE'));
  const readme = pack.files.find(f => f.relPath === 'README.md').content;
  assert.ok(!readme.includes('## License'));
});

test('benchmark SVG is emitted only when enabled with >= 2 valid rows', () => {
  const base = {
    repo: 'acme/bench-test',
    tagline: 'Benchmark gating test.',
    stack: 'node',
    license: 'MIT',
    benchTitle: 'Latency',
    benchUnit: 'ms',
    benchEnv: 'Node 22',
    include: { benchSvg: true, license: true },
  };
  const oneRow = generateStarterPack({ ...base, benchRows: [{ label: 'a', value: '1', primary: true }] });
  assert.ok(!oneRow.files.some(f => f.relPath === 'assets/benchmark-dark.svg'));

  const twoRows = generateStarterPack({
    ...base,
    benchRows: [
      { label: 'a', value: '1.2', primary: true },
      { label: 'b', value: '4.8', primary: false },
    ],
  });
  assert.ok(twoRows.files.some(f => f.relPath === 'assets/benchmark-dark.svg'));
  assert.ok(twoRows.files.some(f => f.relPath === 'assets/benchmark-light.svg'));
});
