import { lessons, prelude, proofAt, type Lesson } from './sets';

export type ProofMessage = { line?: number; text: string };
export type CheckResult =
  | { kind: 'complete'; axioms: string[]; notes: ProofMessage[] }
  | { kind: 'goals' | 'error'; messages: ProofMessage[] }
  | { kind: 'restricted'; line: number }
  | { kind: 'busy' | 'unavailable' | 'timeout' | 'limit' };

export const proofLimit = 12000;

export function statement(lesson: Lesson) {
  return 'theorem ' + lesson.name + ' : ' + lesson.claim + ' := by';
}

// The editor starts at the first tactic. Nested blocks retain their relative indentation.
export function fromGuided(lesson: Lesson, answers: readonly string[], entry: string) {
  const { text, indent, move } = proofAt(lesson, answers);
  const lines = text.split('\n').slice(1);
  if (move && entry.trim()) lines.push(indent + entry.trim());
  return lines.map(line => line.slice(2)).join('\n');
}

export function submission(lesson: Lesson, body: string) {
  const header = prelude + '\n\n' + statement(lesson) + '\n';
  const tactics = body.replace(/\r\n?/g, '\n').split('\n');
  const proof = header + tactics.map(line => '  ' + line).join('\n') + '\n\n';
  const end = 'end SetSteps\n';
  const firstLine = header.split('\n').length;
  return {
    source: proof + end,
    check: proof + '#print axioms ' + lesson.name + '\n' + end,
    firstLine,
    reportLine: firstLine + tactics.length + 1,
  };
}

export function leanWebLink(source: string) {
  return 'https://live.lean-lang.org/#project=mathlib-stable&code=' + encodeURIComponent(source);
}

export function initialLesson(query: string, local: boolean) {
  const params = new URLSearchParams(query);
  const index = Number(params.get('exercise')) - 1;
  const mode = params.get('mode');
  return {
    index: Number.isInteger(index) && lessons[index] ? index : local ? 1 : 0,
    free: mode === 'free' || (local && mode !== 'guided'),
  };
}

export function typeDifference(text: string) {
  const match = /^Type mismatch\n  (.+)\nhas type\n  (.+)\nbut is expected to have type\n  (.+)$/u.exec(text.trim());
  if (match) return { term: match[1], given: match[2], goal: match[3] };
}
