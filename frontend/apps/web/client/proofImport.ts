import type { GitHubLeanProject } from './leanProject';
import { leanOutline } from './leanOutline';

export type ProofTarget = { qualifiedName: string; line: number; sorry: boolean };

export type ProofRange = NonNullable<GitHubLeanProject['range']>;

export function parsePreviewRange(input: string, lines: number): ProofRange | undefined {
  const match = /^#?L?(\d+)(?:\s*-\s*L?(\d+))?$/iu.exec(input.trim());
  if (!match) return;
  const start = Number(match[1]);
  const end = Number(match[2] ?? match[1]);
  if (start >= 1 && start <= end && end <= lines) return { start, end };
}

// The outline masks comments and strings and stops each body at the next named
// declaration or scope. Stop at other top-level commands, too, including unnamed examples.
const nextCommand =
  /^(?:#|@\[|(?:example|instance|open|variable|universe|attribute|set_option|notation|macro|syntax|export|mutual)\b)/u;

function markProofLines(body: string, line: number, id: number, owners: Uint32Array) {
  const indent = body.search(/\S/u);
  let start = 0;
  while (start < body.length) {
    const end = body.indexOf('\n', start);
    const row = body.slice(start, end === -1 ? body.length : end);
    const offset = row.search(/\S/u);
    if (offset >= 0) {
      // The declaration itself can begin with an attribute such as @[simp].
      if (start > 0 && offset <= indent && nextCommand.test(row.slice(offset))) break;
      owners[line] = id;
    }
    if (end === -1) break;
    start = end + 1;
    line++;
  }
}

export function targetForRange(targets: ProofTarget[], owners: Uint32Array, range: ProofRange) {
  const id = owners[range.start];
  return id && owners[range.end] === id ? targets[id - 1] : undefined;
}

// Keep one character offset per block, so paging near the end of a long file
// reads only a small part of the source and never splits the whole file into rows.
const blockLines = 128;
export const previewPageSize = 10;

export function indexProof(source: string, range?: ProofRange) {
  const offsets = [0];
  let lines = 0;
  for (let i = 0; i < source.length; i++) {
    if (source[i] === '\n' || (source[i] === '\r' && source[i + 1] !== '\n')) {
      lines++;
      if (lines % blockLines === 0) offsets.push(i + 1);
    }
  }
  if (source && !/[\r\n]$/u.test(source)) lines++;
  // One-based owner IDs leave zero for lines outside a proof. Resolve jumps and
  // GitHub links from this same index, without rescanning the source on each jump.
  const owners = new Uint32Array(lines + 1);
  const targets: ProofTarget[] = [];
  leanOutline(source, Infinity, ({ kind, qualifiedName, line, sorry }, body) => {
    if (kind !== 'theorem') return;
    targets.push({ qualifiedName, line, sorry });
    markProofLines(body, line, targets.length, owners);
  });
  const linked = range && targetForRange(targets, owners, range)?.qualifiedName;
  return { targets, lines, linked, offsets, owners };
}

export function previewLines(source: string, offsets: number[], first: number) {
  const block = Math.floor((first - 1) / blockLines);
  const rows: { line: number; text: string }[] = [];
  let start = offsets[block];
  if (start === undefined) return rows;
  const breaks = /\r\n?|\n/gu;
  breaks.lastIndex = start;
  for (let line = block * blockLines + 1; start < source.length && rows.length < previewPageSize; line++) {
    const ending = breaks.exec(source);
    if (line >= first) {
      const end = ending?.index ?? source.length;
      const text = source.slice(start, end);
      // Bound rendering for generated, single-line expressions. Import uses the original source.
      rows.push({ line, text: text.length > 2048 ? text.slice(0, 2048).replace(/[\uD800-\uDBFF]$/u, '') + '…' : text });
    }
    if (!ending) break;
    start = breaks.lastIndex;
  }
  return rows;
}

export function selectedTarget(targets: ProofTarget[], chosen: string) {
  if (chosen) return targets.find(item => item.qualifiedName === chosen);
  return targets.findLast(item => !item.sorry) ?? targets.at(-1);
}

export function matchingTargets(targets: ProofTarget[], query: string, owners?: Uint32Array) {
  const term = query.trim().toLowerCase();
  if (!term) return targets;
  if (owners) {
    const range = parsePreviewRange(term, owners.length - 1);
    const target = range && targetForRange(targets, owners, range);
    if (target) return [target];
    if (/^#?l\d+(?:-l?\d+)?$/u.test(term)) return [];
  } else {
    const line = /^l?(\d+)$/u.exec(term);
    if (line) {
      const exact = targets.filter(item => item.line === Number(line[1]));
      if (exact.length || term.startsWith('l')) return exact;
    }
  }
  return targets.filter(item => item.qualifiedName.toLowerCase().includes(term));
}

// Only unwrap a single, explicitly labelled block pasted as a whole file.
export function pastedLeanSource(text: string) {
  const source = text.replace(/^\uFEFF/u, '').replace(/\r\n?/gu, '\n');
  const block = /^\s*```[ \t]*lean4?[ \t]*\n(?:([\s\S]*?)\n)?[ \t]*```\s*$/iu.exec(source);
  if (!block) return source;
  const code = block[1] ?? '';
  if (/^[ \t]*```/mu.test(code)) return source;
  return code;
}
