// Safe escaping, slug parsing, and formatting helpers. Zero external dependencies.

export function escXml(unsafe) {
  return String(unsafe ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escMdCell(value) {
  return String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|')
    .trim();
}

export function escYamlStr(value) {
  return JSON.stringify(String(value ?? ''));
}

export function parseRepoSlug(raw) {
  const input = String(raw ?? '').trim();
  if (!input) return { owner: '', name: '', slug: '' };

  const ghMatch = input.match(
    /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git|\/.*)?$/i
  );
  if (ghMatch) {
    const owner = ghMatch[1];
    const name = ghMatch[2];
    return { owner, name, slug: `${owner}/${name}` };
  }

  const slashMatch = input.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (slashMatch) {
    return { owner: slashMatch[1], name: slashMatch[2], slug: `${slashMatch[1]}/${slashMatch[2]}` };
  }

  const safeName = input.replace(/[^A-Za-z0-9_.-]/g, '-').replace(/^-+|-+$/g, '');
  return { owner: '', name: safeName, slug: safeName };
}

export function sanitizeFolderName(name) {
  const cleaned = String(name ?? 'project')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'project';
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  return kb < 10 ? `${kb.toFixed(1)} KB` : `${Math.round(kb)} KB`;
}

export function byteLength(str) {
  return new TextEncoder().encode(String(str ?? '')).length;
}

export function isValidHexColor(color) {
  return /^#[0-9a-fA-F]{6}$/.test(String(color ?? '').trim());
}
