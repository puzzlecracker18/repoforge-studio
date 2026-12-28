// Paired dark/light minimal typographic SVG generators for GitHub READMEs.
// Pure vector output, zero external fonts, safe under GitHub's camo proxy.

import { escXml, isValidHexColor } from './escape.js';

const THEMES = {
  dark: {
    bg: '#0f1114',
    surface: '#161a20',
    border: '#272d36',
    grid: '#1d222a',
    text: '#eef1f4',
    muted: '#8d96a5',
    faint: '#5a6370',
    prompt: '#6ea8fe',
    success: '#4cc38a',
    barTrack: '#222730',
  },
  light: {
    bg: '#f7f7f5',
    surface: '#ffffff',
    border: '#d8dce2',
    grid: '#eceee9',
    text: '#14171c',
    muted: '#57606a',
    faint: '#8c959f',
    prompt: '#1d4ed8',
    success: '#1a7f37',
    barTrack: '#e6e8ec',
  },
};

function wrapLines(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if ((current + ' ' + word).length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        current = word;
      } else {
        current = word;
      }
    }
    if (lines.length >= maxLines) break;
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (lines.length === maxLines && current) {
    const last = lines[maxLines - 1];
    if (last !== current && last.length + 1 + current.length > maxChars) {
      lines[maxLines - 1] = last.slice(0, Math.max(1, maxChars - 1)).trimEnd() + '...';
    }
  }
  return lines.slice(0, maxLines);
}

/**
 * Generate a crisp, restrained typographic repository header SVG.
 */
export function buildHeaderSvg({ repo, tagline, stackLabel, license, accent, theme }) {
  const t = THEMES[theme === 'light' ? 'light' : 'dark'];
  const accentColor = isValidHexColor(accent) ? accent : (theme === 'light' ? '#2563eb' : '#4c8bf5');
  const W = 960;
  const H = 228;

  const titleRaw = String(repo || 'owner/project').trim();
  const slashIdx = titleRaw.indexOf('/');
  const ownerPart = slashIdx > 0 ? titleRaw.slice(0, slashIdx + 1) : '';
  const namePart = slashIdx > 0 ? titleRaw.slice(slashIdx + 1) : titleRaw;
  const titleSize = namePart.length > 26 ? 34 : namePart.length > 18 ? 40 : 48;

  const descLines = wrapLines(tagline || 'Describe what this repository does in one clear sentence.', 74, 2);
  const metaParts = [stackLabel, license && license !== 'none' ? license : ''].filter(Boolean);
  const metaLine = metaParts.join('   /   ');

  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="52" y="${138 + idx * 25}" class="desc">${escXml(line)}</text>`
    )
    .join('\n  ');

  const metaSvg = metaLine
    ? `<text x="52" y="198" class="meta">${escXml(metaLine)}</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escXml(titleRaw)} header">
  <defs>
    <pattern id="grid-${theme}" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="${t.grid}" stroke-width="1"/>
    </pattern>
    <style>
      .owner { font-family: ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 14px; fill: ${t.muted}; }
      .name { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; font-size: ${titleSize}px; font-weight: 700; letter-spacing: -0.03em; fill: ${t.text}; }
      .desc { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; font-size: 17px; fill: ${t.muted}; }
      .meta { font-family: ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 12.5px; fill: ${t.faint}; letter-spacing: 0.02em; }
    </style>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${t.bg}" stroke="${t.border}"/>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="9" fill="url(#grid-${theme})" opacity="0.55"/>
  <rect x="0.5" y="28" width="4" height="${H - 56}" rx="2" fill="${accentColor}"/>
  <line x1="52" y1="176" x2="${W - 52}" y2="176" stroke="${t.border}" stroke-width="1"/>
  ${ownerPart ? `<text x="52" y="54" class="owner">${escXml(ownerPart)}</text>` : ''}
  <text x="52" y="${ownerPart ? 102 : 94}" class="name">${escXml(namePart)}</text>
  ${descSvg}
  ${metaSvg}
</svg>
`;
}

/**
 * Parse lines entered for the static terminal SVG.
 * Lines starting with "$ " render as commands, "# " as comments, others as output.
 */
export function parseTerminalLines(raw) {
  return String(raw ?? '')
    .split(/\r?\n/)
    .map(line => line.trimEnd())
    .filter(line => line.trim().length > 0)
    .slice(0, 14)
    .map(line => {
      if (line.startsWith('$ ')) return { kind: 'cmd', text: line.slice(2) };
      if (line.startsWith('# ')) return { kind: 'comment', text: line };
      return { kind: 'out', text: line };
    });
}

export function buildTerminalSvg({ title, linesRaw, accent, theme }) {
  const t = THEMES[theme === 'light' ? 'light' : 'dark'];
  const accentColor = isValidHexColor(accent) ? accent : t.prompt;
  const rows = parseTerminalLines(linesRaw);
  const W = 820;
  const headerH = 38;
  const lineH = 24;
  const padY = 20;
  const H = Math.max(132, headerH + padY * 2 + Math.max(1, rows.length) * lineH);
  const winTitle = String(title || 'terminal').trim();

  const body = rows.length
    ? rows
        .map((row, idx) => {
          const y = headerH + padY + idx * lineH + 16;
          if (row.kind === 'cmd') {
            return `<text x="22" y="${y}" class="cmd"><tspan fill="${accentColor}">$</tspan> ${escXml(row.text)}</text>`;
          }
          if (row.kind === 'comment') {
            return `<text x="22" y="${y}" class="comment">${escXml(row.text)}</text>`;
          }
          return `<text x="22" y="${y}" class="out">${escXml(row.text)}</text>`;
        })
        .join('\n  ')
    : `<text x="22" y="${headerH + padY + 16}" class="comment"># Add commands starting with "$ " to render a real CLI session</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escXml(winTitle)}">
  <defs>
    <style>
      .title { font-family: ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 12px; fill: ${t.muted}; }
      .cmd { font-family: ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 13.5px; fill: ${t.text}; font-weight: 500; }
      .out { font-family: ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 13px; fill: ${t.muted}; }
      .comment { font-family: ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 13px; fill: ${t.faint}; }
    </style>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${t.bg}" stroke="${t.border}"/>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${headerH}" rx="10" fill="${t.surface}" stroke="${t.border}"/>
  <rect x="1" y="${headerH - 8}" width="${W - 2}" height="9" fill="${t.surface}"/>
  <line x1="0" y1="${headerH}" x2="${W}" y2="${headerH}" stroke="${t.border}"/>
  <circle cx="20" cy="${headerH / 2}" r="4.5" fill="${t.faint}" opacity="0.5"/>
  <circle cx="36" cy="${headerH / 2}" r="4.5" fill="${t.faint}" opacity="0.5"/>
  <circle cx="52" cy="${headerH / 2}" r="4.5" fill="${t.faint}" opacity="0.5"/>
  <text x="${W / 2}" y="${headerH / 2 + 4}" text-anchor="middle" class="title">${escXml(winTitle)}</text>
  ${body}
</svg>
`;
}

/**
 * Optional measured benchmark chart SVG (only generated when user provides real rows).
 */
export function buildBenchmarkSvg({ title, unit, env, rows, direction, accent, theme }) {
  const validRows = (rows || []).filter(r => r && r.label && Number.isFinite(Number(r.value)) && Number(r.value) >= 0);
  if (validRows.length < 2) return '';

  const t = THEMES[theme === 'light' ? 'light' : 'dark'];
  const accentColor = isValidHexColor(accent) ? accent : t.prompt;
  const maxVal = Math.max(...validRows.map(r => Number(r.value)), 0.0001);
  const W = 820;
  const topY = 82;
  const rowH = 44;
  const H = topY + validRows.length * rowH + 34;
  const labelW = 240;
  const barX = 28 + labelW;
  const barMaxW = 400;
  const dirLabel = direction === 'higher' ? 'Higher is better' : 'Lower is better';

  const bars = validRows
    .map((row, idx) => {
      const val = Number(row.value);
      const y = topY + idx * rowH;
      const bw = Math.max(4, (val / maxVal) * barMaxW);
      const fill = row.primary ? accentColor : t.faint;
      const valueText = `${val}${unit ? ' ' + unit : ''}`;
      return [
        `<text x="24" y="${y + 18}" class="${row.primary ? 'row-label-p' : 'row-label'}">${escXml(row.label)}</text>`,
        `<rect x="${barX}" y="${y + 5}" width="${barMaxW}" height="18" rx="4" fill="${t.barTrack}"/>`,
        `<rect x="${barX}" y="${y + 5}" width="${bw.toFixed(1)}" height="18" rx="4" fill="${fill}"/>`,
        `<text x="${barX + barMaxW + 14}" y="${y + 19}" class="row-val">${escXml(valueText)}</text>`,
      ].join('\n  ');
    })
    .join('\n  ');

  const subtitle = [env, dirLabel].filter(Boolean).join('  /  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escXml(title || 'Measured benchmark')}">
  <defs>
    <style>
      .title { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; font-size: 16px; font-weight: 650; fill: ${t.text}; }
      .sub { font-family: ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 11.5px; fill: ${t.muted}; }
      .row-label { font-family: ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 12.5px; fill: ${t.muted}; }
      .row-label-p { font-family: ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 12.5px; fill: ${t.text}; font-weight: 600; }
      .row-val { font-family: ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 12.5px; fill: ${t.text}; font-variant-numeric: tabular-nums; }
    </style>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${t.bg}" stroke="${t.border}"/>
  <text x="24" y="34" class="title">${escXml(title || 'Measured Benchmark')}</text>
  <text x="24" y="56" class="sub">${escXml(subtitle)}</text>
  <line x1="24" y1="68" x2="${W - 24}" y2="68" stroke="${t.border}"/>
  ${bars}
  <text x="24" y="${H - 12}" class="sub">User-supplied measurement. Verify method and hardware before quoting.</text>
</svg>
`;
}
