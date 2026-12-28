import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBenchmarkSvg, buildHeaderSvg, buildTerminalSvg } from '../src/svgs.js';

test('SVGs escape XML characters and render both dark and light themes', () => {
  for (const theme of ['dark', 'light']) {
    const header = buildHeaderSvg({
      repo: 'acme/x<y>&z',
      tagline: 'Handles "quotes" & <tags> safely.',
      stackLabel: 'Node.js / TypeScript',
      license: 'MIT',
      accent: '#4c8bf5',
      theme,
    });
    assert.ok(header.startsWith('<svg '));
    assert.ok(header.trimEnd().endsWith('</svg>'));
    assert.ok(header.includes('&lt;y&gt;&amp;z'));
    assert.ok(!header.includes('<tags>'));

    const term = buildTerminalSvg({
      title: 'shell <test>',
      linesRaw: '# comment\n$ echo "<ok>"\n<ok>',
      accent: '#4c8bf5',
      theme,
    });
    assert.ok(term.startsWith('<svg '));
    assert.ok(term.includes('&lt;ok&gt;'));
    assert.ok(!term.includes('<script'));

    const bench = buildBenchmarkSvg({
      title: 'Latency <ms>',
      unit: 'ms',
      env: 'Node 22',
      direction: 'lower',
      accent: '#4c8bf5',
      theme,
      rows: [
        { label: 'a', value: 1.2, primary: true },
        { label: 'b', value: 4.5, primary: false },
      ],
    });
    assert.ok(bench.startsWith('<svg '));
    assert.ok(bench.includes('1.2 ms'));
    assert.ok(bench.includes('Lower is better'));
  }
});

test('buildHeaderSvg rejects invalid hex accent color safely', () => {
  const svg = buildHeaderSvg({
    repo: 'acme/safe',
    tagline: 'Test',
    stackLabel: 'Python',
    license: 'MIT',
    accent: 'red" onclick="alert(1)',
    theme: 'dark',
  });
  assert.ok(!svg.includes('onclick='));
  assert.ok(svg.includes('#4c8bf5'));
});
