import { indexProof, parsePreviewRange, type ProofRange, type ProofTarget } from './proofImport';

export type ProjectSource = { path: string; file: File };
export type ProjectTheorem = ProofTarget & { path: string };
export type ProjectQuery = { term: string; page: number };
export type ProjectSearchRequest = { files: ProjectSource[]; maxBytes: number } | ProjectQuery;
export type ProjectSearchResult = ProjectQuery & {
  results: ProjectTheorem[];
  count: number;
  scanned: number;
  skipped: string[];
};
export const projectPageSize = 8;

export type ProjectPosition = { path: string; range: ProofRange; column?: number };

// Lean diagnostics use one-based lines and zero-based columns. Keep only the
// position, so pasting a compiler message never sends its text to the search worker.
export function projectPosition(query: string): ProjectPosition | undefined {
  const header = query
    .trim()
    .split(/[\r\n]/u, 1)[0]!
    .replace(/^(?:error|warning|info):\s*/iu, '');
  const match = /^(.+?\.lean)(?::(\d+)(?::(\d+))?(?::(?:\s.*)?)?|(#L\d+(?:-L\d+)?))$/iu.exec(header);
  if (!match) return;
  const range = parsePreviewRange(match[2] ?? match[4]!, Number.MAX_SAFE_INTEGER);
  const column = match[3] === undefined ? undefined : Number(match[3]);
  if (!range || (column !== undefined && !Number.isSafeInteger(column))) return;
  const path = match[1]!.replace(/\\/gu, '/').replace(/\/\.\//gu, '/');
  return { path, range, column };
}

// Compare complete path components. An absolute path can include a checkout
// prefix. Prefer the longest matching project path over a root-level namesake.
export function positionFiles(paths: string[], position: ProjectPosition) {
  const requested = position.path.replace(/^\.\//u, '');
  const absolute = /^(?:[a-z]:)?\//iu.test(requested);
  const basename = !position.path.includes('/');
  function matches(file: string, query: string) {
    if (absolute) return query.endsWith('/' + file);
    return file === query || (basename && file.endsWith('/' + query));
  }
  let files = paths.filter(file => matches(file, requested));
  if (!files.length) {
    const lower = requested.toLowerCase();
    files = paths.filter(file => matches(file.toLowerCase(), lower));
  }
  if (!absolute || files.length < 2) return files;
  const longest = files.reduce((size, file) => Math.max(size, file.length), 0);
  return files.filter(file => file.length === longest);
}

// Keep the full catalog in the worker. Only send one page and progress back to the dialog.
export async function scanProject(
  files: ProjectSource[],
  maxBytes: number,
  progress: (scanned: number, skipped: string[], targets: ProjectTheorem[]) => void,
) {
  const targets: ProjectTheorem[] = [];
  const skipped: string[] = [];
  let lastUpdate = performance.now();
  for (const [index, { path, file }] of files.entries()) {
    try {
      if (file.size > maxBytes) throw new Error('size');
      const bytes = await file.arrayBuffer();
      if (bytes.byteLength > maxBytes) throw new Error('size');
      const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      if (source.includes('\0')) throw new Error('encoding');
      for (const target of indexProof(source).targets) targets.push({ ...target, path });
    } catch {
      // An unreadable sibling should not hide declarations in the rest of the project.
      skipped.push(path);
    }
    const now = performance.now();
    if (index + 1 === files.length || now - lastUpdate >= 150) {
      progress(index + 1, skipped, targets);
      lastUpdate = now;
    }
  }
}

export function projectResults(targets: ProjectTheorem[], { term, page }: ProjectQuery) {
  const words = term.trim().toLowerCase().split(/\s+/u).filter(Boolean);
  const exact: ProjectTheorem[] = [];
  const other: ProjectTheorem[] = [];
  const start = page * projectPageSize;
  if (!words.length) return { results: targets.slice(start, start + projectPageSize), count: targets.length };
  for (const target of targets) {
    const name = target.qualifiedName.toLowerCase();
    const file = target.path.toLowerCase();
    if (
      !words.every(word =>
        /^l\d+$/u.test(word) ? word === 'l' + target.line : name.includes(word) || file.includes(word),
      )
    )
      continue;
    if (words.some(word => name === word || name.endsWith('.' + word))) exact.push(target);
    else other.push(target);
  }
  const matches = exact.concat(other);
  return { results: matches.slice(start, start + projectPageSize), count: matches.length };
}
