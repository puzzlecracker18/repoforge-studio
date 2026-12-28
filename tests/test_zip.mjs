import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildZip, crc32 } from '../src/zip.js';
import { generateStarterPack } from '../src/templates.js';

test('crc32 matches standard IEEE check vector', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(crc32(bytes), 0xcbf43926);
});

test('buildZip produces a valid archive verified by Python zipfile', () => {
  const pack = generateStarterPack({
    repo: 'acme/sample-cli',
    tagline: 'Sample CLI tool for testing ZIP round-trip.',
    stack: 'python',
    branch: 'main',
    license: 'MIT',
    copyrightHolder: 'acme',
    accent: '#4c8bf5',
    installCmd: 'pip install -r requirements.txt',
    runCmd: 'python -m unittest',
    features: 'Export: Streams clean output.\nUTF-8 check: Supports café &日本語.',
    terminalLines: '$ python -m unittest\nOK',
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

  const archive = buildZip(pack.files, new Date('2026-12-28T12:00:00Z'));
  assert.equal(archive[0], 0x50); // 'P'
  assert.equal(archive[1], 0x4b); // 'K'
  assert.equal(archive[2], 0x03);
  assert.equal(archive[3], 0x04);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'repoforge-zip-'));
  const zipPath = path.join(tmpDir, 'pack.zip');
  fs.writeFileSync(zipPath, archive);

  const pythonBin = process.platform === 'win32' ? 'python' : 'python3';
  const pyScript = [
    'import json, sys, zipfile',
    'with zipfile.ZipFile(sys.argv[1], "r") as zf:',
    '    bad = zf.testzip()',
    '    assert bad is None, f"CRC mismatch: {bad}"',
    '    out = {info.filename: zf.read(info.filename).decode("utf-8") for info in zf.infolist()}',
    '    print(json.dumps(out))',
  ].join('\n');

  try {
    const raw = execFileSync(pythonBin, ['-c', pyScript, zipPath], { encoding: 'utf8' });
    const extracted = JSON.parse(raw);
    assert.equal(Object.keys(extracted).length, pack.files.length);
    for (const file of pack.files) {
      assert.equal(extracted[file.path], file.content, `content mismatch for ${file.path}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildZip strips directory traversal segments from paths', () => {
  const archive = buildZip([
    { path: '../escape/../../safe.txt', content: 'ok' },
  ]);
  const text = new TextDecoder('utf-8', { fatal: false }).decode(archive);
  assert.ok(text.includes('escape/safe.txt'));
  assert.ok(!text.includes('../'));
});
