// RepoForge client workbench controller. Zero runtime dependencies.

import { byteLength, escXml, formatBytes, parseRepoSlug } from './escape.js';
import { lintPack } from './lint.js';
import { STACKS, generateStarterPack } from './templates.js';
import { buildZip } from './zip.js';

const STORAGE_KEY = 'repoforge.draft.v1';

const DEFAULT_STATE = {
  repo: 'acme/logcheck',
  tagline: 'Scan structured JSON logs and flag unexpected schema changes in CI.',
  stack: 'node',
  branch: 'main',
  license: 'MIT',
  copyrightHolder: 'acme',
  accent: '#4c8bf5',
  installCmd: 'npm install',
  runCmd: 'npm test',
  features: [
    'Schema diffing: Compares incoming log batches against a checked-in JSON baseline.',
    'CI exit codes: Returns non-zero when required fields disappear or change type.',
    'Zero runtime deps: Uses Node built-ins only to keep installs small.',
  ].join('\n'),
  terminalLines: [
    '# Install and run against sample logs',
    '$ npm install',
    '$ npm test',
    'pass 12 tests in 48ms',
  ].join('\n'),
  securityEmail: '',
  benchTitle: '',
  benchUnit: 'ms',
  benchDirection: 'lower',
  benchEnv: '',
  benchRows: [],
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
    coc: false,
    setup: true,
  },
  theme: 'dark',
  backdrop: 'dark',
  view: 'preview',
  selectedRelPath: 'README.md',
};

let state = loadState();
let lastPack = { folder: 'project-starter', files: [] };
let lastLint = { ok: true, errors: 0, warnings: 0, findings: [], passedChecks: [] };
let toastTimer = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      include: { ...DEFAULT_STATE.include, ...(parsed.include || {}) },
      benchRows: Array.isArray(parsed.benchRows) ? parsed.benchRows : [],
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

const el = id => document.getElementById(id);

function showToast(msg) {
  const node = el('toast');
  node.textContent = msg;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    node.hidden = true;
  }, 2400);
}

function applyTheme(theme) {
  state.theme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  el('icon-sun').hidden = state.theme === 'light';
  el('icon-moon').hidden = state.theme === 'dark';
}

function renderBenchRowsEditor() {
  const container = el('bench-rows-container');
  container.innerHTML = '';
  state.benchRows.forEach((row, idx) => {
    const wrap = document.createElement('div');
    wrap.className = 'bench-row';

    const labelInput = document.createElement('input');
    labelInput.type = 'text';
    labelInput.placeholder = 'Target name';
    labelInput.value = row.label || '';
    labelInput.addEventListener('input', () => {
      state.benchRows[idx].label = labelInput.value;
      update();
    });

    const valInput = document.createElement('input');
    valInput.type = 'number';
    valInput.step = 'any';
    valInput.placeholder = 'Value';
    valInput.value = row.value ?? '';
    valInput.addEventListener('input', () => {
      state.benchRows[idx].value = valInput.value;
      update();
    });

    const primaryRadio = document.createElement('input');
    primaryRadio.type = 'radio';
    primaryRadio.name = 'bench-primary';
    primaryRadio.className = 'primary-radio';
    primaryRadio.title = 'Highlight as primary implementation';
    primaryRadio.checked = Boolean(row.primary);
    primaryRadio.addEventListener('change', () => {
      state.benchRows.forEach((r, i) => {
        r.primary = i === idx;
      });
      update();
    });

    const rmBtn = document.createElement('button');
    rmBtn.type = 'button';
    rmBtn.className = 'bench-remove';
    rmBtn.title = 'Remove row';
    rmBtn.textContent = '×';
    rmBtn.addEventListener('click', () => {
      state.benchRows.splice(idx, 1);
      renderBenchRowsEditor();
      update();
    });

    wrap.append(labelInput, valInput, primaryRadio, rmBtn);
    container.appendChild(wrap);
  });
}

function syncInputsFromState() {
  el('input-repo').value = state.repo;
  el('input-tagline').value = state.tagline;
  el('input-stack').value = state.stack;
  el('input-branch').value = state.branch;
  el('input-license').value = state.license;
  el('input-holder').value = state.copyrightHolder;
  el('input-accent').value = state.accent;
  el('accent-readout').textContent = state.accent;
  el('input-install').value = state.installCmd;
  el('input-run').value = state.runCmd;
  el('input-features').value = state.features;
  el('input-terminal').value = state.terminalLines;
  el('input-security-email').value = state.securityEmail;
  el('input-bench-title').value = state.benchTitle;
  el('input-bench-unit').value = state.benchUnit;
  el('input-bench-dir').value = state.benchDirection;
  el('input-bench-env').value = state.benchEnv;

  document.querySelectorAll('input[data-inc]').forEach(cb => {
    const key = cb.dataset.inc;
    cb.checked = Boolean(state.include[key]);
  });

  renderBenchRowsEditor();
}

function renderInlineMd(text) {
  return escXml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(\.\/([^)]+)\)/g, (_, label, path) => {
      return `<a href="#file" data-jump-file="${escXml(path)}">${label}</a>`;
    });
}

function renderMarkdownPreview(md, filesByRel, backdrop) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Picture block embedding generated dark/light SVGs directly
    if (line.trim().startsWith('<picture>')) {
      const block = [];
      while (i < lines.length && !lines[i].includes('</picture>')) {
        block.push(lines[i]);
        i++;
      }
      if (i < lines.length) {
        block.push(lines[i]);
        i++;
      }
      const joined = block.join('\n');
      const mediaRe = new RegExp(`prefers-color-scheme:\\s*${backdrop}\\)\\"\\s+srcset=\\"\\.\\/([^\\"]+)\\"`);
      const m = joined.match(mediaRe) || joined.match(/src="\.\/([^"]+)"/);
      if (m && filesByRel.has(m[1])) {
        out.push(`<div class="md-svg-wrap">${filesByRel.get(m[1]).content}</div>`);
      }
      continue;
    }

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      out.push(`<pre><code>${escXml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    // Table
    if (line.trim().startsWith('|') && i + 1 < lines.length && /^\s*\|[\s:-]+\|/.test(lines[i + 1])) {
      const parseCells = row =>
        row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.replace(/\\\|/g, '|').trim());
      const headers = parseCells(line);
      const aligns = parseCells(lines[i + 1]).map(c => (c.endsWith(':') && !c.startsWith(':') ? 'num' : ''));
      i += 2;
      const bodyRows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        bodyRows.push(parseCells(lines[i]));
        i++;
      }
      const thead = `<tr>${headers.map((h, idx) => `<th class="${aligns[idx]}">${renderInlineMd(h)}</th>`).join('')}</tr>`;
      const tbody = bodyRows
        .map(cells => `<tr>${cells.map((c, idx) => `<td class="${aligns[idx] || ''}">${renderInlineMd(c)}</td>`).join('')}</tr>`)
        .join('');
      out.push(`<table><thead>${thead}</thead><tbody>${tbody}</tbody></table>`);
      continue;
    }

    // Headings
    const hMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (hMatch) {
      const lvl = hMatch[1].length;
      out.push(`<h${lvl}>${renderInlineMd(hMatch[2])}</h${lvl}>`);
      i++;
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(`<li>${renderInlineMd(lines[i].replace(/^\s*[-*]\s+/, ''))}</li>`);
        i++;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Paragraph
    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('<picture>') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('|') &&
      !/^(#{1,3})\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i])
    ) {
      para.push(lines[i].trim());
      i++;
    }
    out.push(`<p>${renderInlineMd(para.join(' '))}</p>`);
  }

  return out.join('\n');
}

function renderLintPanel() {
  const { errors, warnings, findings, passedChecks } = lastLint;
  const summaryParts = [];
  summaryParts.push(`${errors} error${errors === 1 ? '' : 's'}`);
  summaryParts.push(`${warnings} warning${warnings === 1 ? '' : 's'}`);
  summaryParts.push(`${passedChecks.length} passed`);

  const findingsHtml = findings.length
    ? findings
        .map(f => {
          const lineLabel = f.line ? `L${f.line}` : '';
          return `<div class="lint-item">
            <span class="lint-sev ${f.severity}">${f.severity}</span>
            <span>${escXml(f.message)}</span>
            <span class="lint-line">${escXml(lineLabel)}</span>
          </div>`;
        })
        .join('')
    : `<div class="lint-item">
        <span class="lint-sev pass">pass</span>
        <span>No slop phrases, placeholders, or policy mismatches detected.</span>
        <span class="lint-line"></span>
      </div>`;

  const passedHtml = passedChecks
    .map(msg => `<div class="lint-item">
      <span class="lint-sev pass">pass</span>
      <span>${escXml(msg)}</span>
      <span class="lint-line"></span>
    </div>`)
    .join('');

  return `<div class="lint-view">
    <div class="lint-header">
      <h2>Slop lint report</h2>
      <span class="lint-summary">${escXml(summaryParts.join(' · '))}</span>
    </div>
    <div class="lint-list">${findingsHtml}</div>
    <div>
      <h3 class="lint-sub">Passing checks</h3>
      <div class="lint-list">${passedHtml}</div>
    </div>
  </div>`;
}

function update() {
  saveState();
  lastPack = generateStarterPack(state);
  lastLint = lintPack(state, lastPack.files);

  const totalBytes = lastPack.files.reduce((sum, f) => sum + byteLength(f.content), 0);
  el('pack-summary').textContent = `${lastPack.files.length} files · ${formatBytes(totalBytes)}`;

  // Conditional field visibility
  el('terminal-editor-field').hidden = !state.include.terminalSvg;
  el('security-email-field').hidden = !state.include.security;

  // Ensure selected file still exists
  const filesByRel = new Map(lastPack.files.map(f => [f.relPath, f]));
  if (!filesByRel.has(state.selectedRelPath)) {
    state.selectedRelPath = lastPack.files[0]?.relPath || 'README.md';
  }
  const activeFile = filesByRel.get(state.selectedRelPath) || lastPack.files[0];

  // Update lint tab label with real count only when issues exist
  const issueCount = lastLint.errors + lastLint.warnings;
  el('tab-lint').textContent = issueCount > 0 ? `Slop lint (${issueCount})` : 'Slop lint';

  // Update segmented toggles
  document.querySelectorAll('[data-view]').forEach(btn => {
    const active = btn.dataset.view === state.view;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('[data-backdrop]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.backdrop === state.backdrop);
  });
  el('backdrop-switch').hidden = state.view !== 'preview';

  // Render file tree
  const tree = el('file-tree');
  tree.innerHTML = '';
  for (const file of lastPack.files) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tree-btn' + (file.relPath === activeFile?.relPath ? ' active' : '');
    const nameSpan = document.createElement('span');
    nameSpan.className = 'tree-name';
    nameSpan.textContent = file.relPath;
    const sizeSpan = document.createElement('span');
    sizeSpan.className = 'tree-size';
    sizeSpan.textContent = formatBytes(byteLength(file.content));
    btn.append(nameSpan, sizeSpan);
    btn.addEventListener('click', () => {
      state.selectedRelPath = file.relPath;
      if (state.view === 'lint') state.view = 'preview';
      update();
    });
    tree.appendChild(btn);
  }

  // Render stage content
  const stage = el('stage-content');
  const activeBar = el('active-file-bar');

  if (state.view === 'lint') {
    activeBar.hidden = true;
    stage.innerHTML = renderLintPanel();
    return;
  }

  activeBar.hidden = false;
  el('active-file-path').textContent = `${lastPack.folder}/${activeFile.relPath}`;
  el('active-file-size').textContent = formatBytes(byteLength(activeFile.content));

  if (state.view === 'raw') {
    stage.innerHTML = `<pre class="raw-view">${escXml(activeFile.content)}</pre>`;
    return;
  }

  // Preview mode
  const backdropClass = state.backdrop === 'light' ? 'md-frame backdrop-light' : 'md-frame';
  if (activeFile.relPath.endsWith('.md')) {
    stage.innerHTML = `<article class="${backdropClass}">${renderMarkdownPreview(activeFile.content, filesByRel, state.backdrop)}</article>`;
    stage.querySelectorAll('[data-jump-file]').forEach(link => {
      link.addEventListener('click', ev => {
        ev.preventDefault();
        const target = link.dataset.jumpFile;
        if (filesByRel.has(target)) {
          state.selectedRelPath = target;
          update();
        }
      });
    });
  } else if (activeFile.relPath.endsWith('.svg')) {
    const svgBgClass = activeFile.relPath.includes('light') ? 'md-frame backdrop-light' : 'md-frame';
    stage.innerHTML = `<div class="${svgBgClass}"><div class="md-svg-wrap">${activeFile.content}</div></div>`;
  } else {
    stage.innerHTML = `<pre class="raw-view">${escXml(activeFile.content)}</pre>`;
  }
}

function triggerDownload(filename, data, mime) {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function detectStackFromFiles(names, primaryLang) {
  const set = new Set(names.map(n => n.toLowerCase()));
  if (set.has('cargo.toml')) return 'rust';
  if (set.has('go.mod')) return 'go';
  if (set.has('cmakelists.txt') || set.has('meson.build')) return 'cpp';
  if (set.has('pyproject.toml') || set.has('requirements.txt') || set.has('setup.py')) return 'python';
  if (set.has('package.json')) return 'node';

  const lang = String(primaryLang || '').toLowerCase();
  if (lang === 'python') return 'python';
  if (lang === 'rust') return 'rust';
  if (lang === 'go') return 'go';
  if (lang === 'c' || lang === 'c++') return 'cpp';
  if (lang === 'javascript' || lang === 'typescript') return 'node';
  return 'static';
}

function mapSpdxLicense(spdx) {
  if (!spdx) return 'none';
  if (spdx === 'MIT') return 'MIT';
  if (spdx === 'ISC') return 'ISC';
  if (spdx === 'Apache-2.0') return 'Apache-2.0';
  if (spdx.startsWith('GPL-3.0')) return 'GPL-3.0';
  return 'none';
}

async function importFromGitHub(rawInput) {
  const statusEl = el('import-status');
  const { owner, name } = parseRepoSlug(rawInput);
  if (!owner || !name) {
    statusEl.textContent = 'Enter owner/repo or a full GitHub repository URL.';
    statusEl.className = 'helper-text is-err';
    return;
  }

  const btn = el('btn-fetch');
  btn.disabled = true;
  btn.textContent = 'Loading';
  statusEl.textContent = `Fetching ${owner}/${name} from GitHub...`;
  statusEl.className = 'helper-text';

  try {
    const repoResp = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!repoResp.ok) {
      throw new Error(repoResp.status === 404 ? 'Repository not found or private.' : `GitHub API returned ${repoResp.status}.`);
    }
    const repo = await repoResp.json();

    let fileNames = [];
    const contentsResp = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/contents`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (contentsResp.ok) {
      const contents = await contentsResp.json();
      if (Array.isArray(contents)) fileNames = contents.map(c => c.name);
    }

    const detectedStack = detectStackFromFiles(fileNames, repo.language);
    const stackDef = STACKS[detectedStack];
    const mappedLic = mapSpdxLicense(repo.license?.spdx_id);

    state.repo = repo.full_name || `${owner}/${name}`;
    state.tagline = repo.description || '';
    state.stack = detectedStack;
    state.branch = repo.default_branch || 'main';
    state.license = mappedLic;
    state.include.license = mappedLic !== 'none';
    state.copyrightHolder = repo.owner?.login || owner;
    state.installCmd = stackDef.installDefault;
    state.runCmd = stackDef.runDefault;
    state.terminalLines = [
      `# ${state.repo}`,
      `$ ${stackDef.installDefault}`,
      `$ ${stackDef.runDefault}`,
    ].join('\n');

    syncInputsFromState();
    update();

    const detectedSummary = fileNames.length
      ? `Imported ${state.repo} (${stackDef.label}, ${fileNames.length} root entries detected).`
      : `Imported ${state.repo} (${stackDef.label}).`;
    statusEl.textContent = detectedSummary;
    statusEl.className = 'helper-text is-ok';
    showToast(`Imported ${state.repo}`);
  } catch (err) {
    statusEl.textContent = err.message || 'Could not reach GitHub API.';
    statusEl.className = 'helper-text is-err';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Fetch';
  }
}

function bindEvents() {
  el('btn-theme').addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    saveState();
  });

  el('import-form').addEventListener('submit', ev => {
    ev.preventDefault();
    importFromGitHub(el('input-import').value);
  });

  const textBindings = [
    ['input-repo', 'repo'],
    ['input-tagline', 'tagline'],
    ['input-branch', 'branch'],
    ['input-holder', 'copyrightHolder'],
    ['input-install', 'installCmd'],
    ['input-run', 'runCmd'],
    ['input-features', 'features'],
    ['input-terminal', 'terminalLines'],
    ['input-security-email', 'securityEmail'],
    ['input-bench-title', 'benchTitle'],
    ['input-bench-unit', 'benchUnit'],
    ['input-bench-env', 'benchEnv'],
  ];
  for (const [id, key] of textBindings) {
    el(id).addEventListener('input', ev => {
      state[key] = ev.target.value;
      update();
    });
  }

  el('input-stack').addEventListener('change', ev => {
    const prev = STACKS[state.stack];
    const nextKey = ev.target.value;
    const next = STACKS[nextKey];
    state.stack = nextKey;
    if (next && (!state.installCmd.trim() || (prev && state.installCmd === prev.installDefault))) {
      state.installCmd = next.installDefault;
      el('input-install').value = next.installDefault;
    }
    if (next && (!state.runCmd.trim() || (prev && state.runCmd === prev.runDefault))) {
      state.runCmd = next.runDefault;
      el('input-run').value = next.runDefault;
    }
    update();
  });

  el('input-license').addEventListener('change', ev => {
    state.license = ev.target.value;
    if (state.license === 'none') {
      state.include.license = false;
      const licCb = document.querySelector('input[data-inc="license"]');
      if (licCb) licCb.checked = false;
    }
    update();
  });

  el('input-accent').addEventListener('input', ev => {
    state.accent = ev.target.value;
    el('accent-readout').textContent = state.accent;
    update();
  });

  el('input-bench-dir').addEventListener('change', ev => {
    state.benchDirection = ev.target.value;
    update();
  });

  document.querySelectorAll('input[data-inc]').forEach(cb => {
    cb.addEventListener('change', () => {
      state.include[cb.dataset.inc] = cb.checked;
      update();
    });
  });

  el('btn-add-bench').addEventListener('click', () => {
    state.benchRows.push({ label: '', value: '', primary: state.benchRows.length === 0 });
    renderBenchRowsEditor();
    update();
  });

  document.querySelectorAll('[data-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.view = btn.dataset.view;
      update();
    });
  });

  document.querySelectorAll('[data-backdrop]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.backdrop = btn.dataset.backdrop;
      update();
    });
  });

  el('btn-copy-file').addEventListener('click', async () => {
    const file = lastPack.files.find(f => f.relPath === state.selectedRelPath);
    if (!file) return;
    try {
      await navigator.clipboard.writeText(file.content);
      showToast(`Copied ${file.relPath}`);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = file.content;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(`Copied ${file.relPath}`);
    }
  });

  el('btn-download-file').addEventListener('click', () => {
    const file = lastPack.files.find(f => f.relPath === state.selectedRelPath);
    if (!file) return;
    const base = file.relPath.split('/').pop();
    const mime = base.endsWith('.svg') ? 'image/svg+xml;charset=utf-8' : 'text/plain;charset=utf-8';
    triggerDownload(base, file.content, mime);
    showToast(`Saved ${base}`);
  });

  el('btn-download-zip').addEventListener('click', () => {
    const archive = buildZip(lastPack.files);
    const filename = `${lastPack.folder}.zip`;
    triggerDownload(filename, archive, 'application/zip');
    showToast(`Downloaded ${filename} (${formatBytes(archive.length)})`);
  });
}

applyTheme(state.theme);
syncInputsFromState();
bindEvents();
update();
