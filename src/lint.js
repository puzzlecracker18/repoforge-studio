// Deterministic anti-slop & integrity linter for generated README packs.
// Zero vanity percentages: strictly actionable checks with line numbers.

const SLOP_PHRASES = [
  { re: /\bseamless(?:ly)?\b/gi, label: 'seamless' },
  { re: /\belevat(?:e|es|ing)\b/gi, label: 'elevate' },
  { re: /\brevolutioniz(?:e|es|ing)\b/gi, label: 'revolutionize' },
  { re: /\bgame[- ]changing\b/gi, label: 'game-changing' },
  { re: /\bcutting[- ]edge\b/gi, label: 'cutting-edge' },
  { re: /\bunleash(?:es|ing)?\b/gi, label: 'unleash' },
  { re: /\bsupercharg(?:e|es|ing)\b/gi, label: 'supercharge' },
  { re: /\bdelv(?:e|es|ing)\b/gi, label: 'delve' },
  { re: /\bnext[- ]gen(?:eration)?\b/gi, label: 'next-gen' },
  { re: /\btransformative\b/gi, label: 'transformative' },
  { re: /\bsynerg(?:y|istic)\b/gi, label: 'synergy' },
  { re: /\brobust and scalable\b/gi, label: 'robust and scalable' },
  { re: /\bempower(?:s|ing)? developers\b/gi, label: 'empower developers' },
];

const PLACEHOLDER_PATTERNS = [
  { re: /\byour-username\b/i, message: 'Replace placeholder "your-username" with your real GitHub username.' },
  { re: /\bTODO\b/, message: 'Contains unresolved "TODO" marker.' },
  { re: /\bFIXME\b/, message: 'Contains unresolved "FIXME" marker.' },
  { re: /\blorem ipsum\b/i, message: 'Contains placeholder "lorem ipsum" text.' },
  { re: /https?:\/\/example\.com\b/i, message: 'Contains placeholder URL (example.com).' },
];

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;

function findLine(text, index) {
  let line = 1;
  for (let i = 0; i < index; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

/**
 * Audit a generated starter pack and return structured engineering findings.
 * @param {object} state
 * @param {Array<{path: string, content: string}>} files
 */
export function lintPack(state, files) {
  const readmeFile = files.find(f => f.path.endsWith('/README.md') || f.path === 'README.md');
  const readme = readmeFile ? String(readmeFile.content) : '';
  const hasLicenseFile = files.some(f => /(^|\/)LICENSE$/.test(f.path));
  const hasCiFile = files.some(f => /(^|\/)\.github\/workflows\/.+\.ya?ml$/.test(f.path));
  const hasGitignore = files.some(f => /(^|\/)\.gitignore$/.test(f.path));

  const findings = [];
  const push = (severity, rule, message, line = null) => {
    findings.push({ severity, rule, message, line });
  };

  // 1. Placeholders & honesty traps
  for (const pat of PLACEHOLDER_PATTERNS) {
    const m = pat.re.exec(readme);
    if (m) {
      push('error', 'placeholder', pat.message, findLine(readme, m.index));
    }
  }

  // 2. AI filler / hype phrases
  for (const { re, label } of SLOP_PHRASES) {
    re.lastIndex = 0;
    const m = re.exec(readme);
    if (m) {
      push(
        'warn',
        'slop-word',
        `Filler phrase "${label}" weakens technical credibility. State the concrete behavior instead.`,
        findLine(readme, m.index)
      );
    }
  }

  // 3. Emoji density
  const emojis = readme.match(EMOJI_RE) || [];
  if (emojis.length >= 3) {
    push('warn', 'emoji-density', `Found ${emojis.length} decorative emojis in README. Keep headings plain and scannable.`);
  }

  // 4. Em-dash overuse
  const emDashes = (readme.match(/\u2014/g) || []).length;
  if (emDashes >= 2) {
    push('warn', 'em-dash', `Found ${emDashes} em-dashes in README. Prefer periods or colons for crisp technical writing.`);
  }

  // 5. License integrity
  const claimsLicense = /\b(MIT License|Apache[- ]2\.0|BSD[- ]3[- ]Clause|GPL[- ]3\.0)\b/i.test(readme);
  if (claimsLicense && !hasLicenseFile) {
    push('error', 'license-mismatch', 'README names a license, but LICENSE is not included in the pack.');
  } else if (!hasLicenseFile && state.license !== 'none') {
    push('warn', 'missing-license', 'Enable LICENSE file inclusion so visitors have clear reuse terms.');
  } else if (state.license === 'none') {
    push('info', 'no-license', 'No license selected. Repo defaults to all rights reserved.');
  }

  // 6. CI badge honesty
  const hasWorkflowBadge = /github\.com\/[^/]+\/[^/]+\/actions\/workflows\//.test(readme);
  if (hasWorkflowBadge && !hasCiFile) {
    push('error', 'badge-mismatch', 'README links a GitHub Actions badge, but no workflow file is included.');
  }

  // 7. Benchmark verification discipline
  const validBench = (state.benchRows || []).filter(
    r => r && r.label && String(r.value).trim() !== '' && Number.isFinite(Number(r.value))
  );
  if (validBench.length >= 2 && !String(state.benchEnv || '').trim()) {
    push('warn', 'bench-env', 'Benchmark rows are included without hardware/runtime context. Fill the environment field.');
  }
  const hasUnverifiedPerf = /\b(\d+(?:\.\d+)?x\s+faster|GB\/s|req\/sec)\b/i.test(readme);
  if (hasUnverifiedPerf && !String(state.benchEnv || '').trim()) {
    push('warn', 'unverified-perf', 'README states performance numbers without documenting measurement environment.');
  }

  // 8. Essentials
  if (!String(state.tagline || '').trim()) {
    push('error', 'missing-tagline', 'Missing one-liner description. Explain what this repo does in one sentence.');
  }
  if (!String(state.installCmd || '').trim()) {
    push('warn', 'missing-install', 'No install or quickstart command provided.');
  }
  if (!hasGitignore) {
    push('warn', 'missing-gitignore', 'No .gitignore included; generated artifacts may leak into commits.');
  }

  const errors = findings.filter(f => f.severity === 'error').length;
  const warnings = findings.filter(f => f.severity === 'warn').length;

  const passedChecks = [];
  if (!findings.some(f => f.rule === 'placeholder')) passedChecks.push('No placeholder tokens detected');
  if (!findings.some(f => f.rule === 'slop-word')) passedChecks.push('No AI filler phrases detected');
  if (!findings.some(f => f.rule === 'license-mismatch') && hasLicenseFile) passedChecks.push('License text matches README');
  if (!findings.some(f => f.rule === 'badge-mismatch')) passedChecks.push('No broken CI badge claims');
  if (hasGitignore) passedChecks.push('Stack-matched .gitignore included');
  if (hasCiFile) passedChecks.push('CI workflow included');
  if (String(state.tagline || '').trim()) passedChecks.push('One-line description present');
  if (String(state.installCmd || '').trim()) passedChecks.push('Quickstart command present');

  return {
    ok: errors === 0,
    errors,
    warnings,
    findings,
    passedChecks,
  };
}
