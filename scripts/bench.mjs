#!/usr/bin/env node
// Reproducible local benchmark for RepoForge. Prints exact measured numbers + environment.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { lintPack } from '../src/lint.js';
import { generateStarterPack } from '../src/templates.js';
import { buildZip } from '../src/zip.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function percentile(sorted, p) {
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

function measureMs(iterations, fn) {
  // Warmup
  for (let i = 0; i < 50; i++) fn();
  const samples = [];
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    fn();
    samples.push(performance.now() - t0);
  }
  samples.sort((a, b) => a - b);
  return {
    medianMs: Number(percentile(samples, 50).toFixed(4)),
    p95Ms: Number(percentile(samples, 95).toFixed(4)),
    minMs: Number(samples[0].toFixed(4)),
  };
}

const sampleState = {
  repo: 'puzzlecracker18/repoforge-studio',
  tagline: 'Zero-dependency browser generator for GitHub starter packs with dark/light SVGs, stack CI, and a deterministic README linter.',
  stack: 'static',
  branch: 'main',
  license: 'MIT',
  copyrightHolder: 'ROHIT SHARMA',
  accent: '#4c8bf5',
  installCmd: 'python -m http.server 8000',
  runCmd: 'node --test tests/*.mjs',
  features: [
    'Real ZIP export: Pure-JS CRC-32 STORE archive writer builds an unzip-ready folder with zero CDN libraries.',
    'GitHub repo import: Fetches public repo metadata and detects stack files automatically when online.',
    'Paired dark/light SVGs: Emits minimal header, terminal, and optional benchmark vectors using prefers-color-scheme.',
    'Slop lint: Deterministic checks for filler phrases, unresolved placeholders, license mismatches, and missing CI.',
  ].join('\n'),
  terminalLines: [
    '$ node --test tests/*.mjs',
    '$ node scripts/bench.mjs',
  ].join('\n'),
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
};

const samplePack = generateStarterPack(sampleState);
const sampleZip = buildZip(samplePack.files, new Date('2026-12-28T12:00:00Z'));

const ITERATIONS = 1000;
const packTiming = measureMs(ITERATIONS, () => generateStarterPack(sampleState));
const zipTiming = measureMs(ITERATIONS, () => buildZip(samplePack.files));
const lintTiming = measureMs(ITERATIONS, () => lintPack(sampleState, samplePack.files));

// App footprint (HTML + CSS + src/*.js)
const appFiles = [
  'index.html',
  'styles.css',
  'src/app.js',
  'src/escape.js',
  'src/lint.js',
  'src/svgs.js',
  'src/templates.js',
  'src/zip.js',
];
const fileSizes = Object.fromEntries(
  appFiles.map(rel => [rel, fs.statSync(path.join(ROOT, rel)).size])
);
const totalAppBytes = Object.values(fileSizes).reduce((a, b) => a + b, 0);
const headerSvgBytes = samplePack.files.find(f => f.relPath === 'assets/header-dark.svg').content.length;
const terminalSvgBytes = samplePack.files.find(f => f.relPath === 'assets/terminal-dark.svg').content.length;

const result = {
  measuredAt: new Date().toISOString().slice(0, 10),
  environment: {
    node: process.version,
    os: `${os.type()} ${os.release()} (${os.arch()})`,
    cpu: os.cpus()[0]?.model?.trim() || 'unknown',
    iterations: ITERATIONS,
  },
  appFootprintBytes: totalAppBytes,
  fileSizes,
  generatedPack: {
    fileCount: samplePack.files.length,
    zipBytes: sampleZip.length,
    headerDarkSvgBytes: headerSvgBytes,
    terminalDarkSvgBytes: terminalSvgBytes,
  },
  timings: {
    generatePack: packTiming,
    encodeZip: zipTiming,
    lintPack: lintTiming,
  },
};

console.log(JSON.stringify(result, null, 2));
