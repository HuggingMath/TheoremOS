import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { maskLeanCommentsAndStrings } from '../../src/math/leanSyntax';
import { parseLeanDiagnosticOutput } from '../../src/math/leanDiagnosticMessages';
import { runMathematicsSandboxedCommand, type MathematicsSandboxCommandResult } from '../../src/math/verifier';
import type { Lesson } from './sets';
import { proofLimit, submission, type CheckResult } from './proofDraft';

export const toolchain = 'leanprover/lean4:v4.37.1';
export const mathlib = '58f6e1abecd1dd1ec62c854c5c1d0aa266502bcf';
const standardAxioms = new Set(['propext', 'Classical.choice', 'Quot.sound']);

// This exercise takes a tactic block, not a file or a project. Execution is always isolated by the harness.
const restricted =
  /(?<![\p{L}\p{M}\p{N}_'])(sorry|admit|sorryAx|native_decide|axiom|unsafe|implemented_by|extern|trustCompiler|ofReduceBool|ofReduceNat|skipKernelTC|addDecl|addAndCompile|run_cmd|run_elab|run_meta|run_tac|by_elab|elab|macro|syntax|set_option|import|namespace|section|end|theorem|lemma|def|instance|opaque|inductive|structure|initialize)(?![\p{L}\p{M}\p{N}_'])|#\w+|\+\s*native\b/gu;

export function validateBody(body: string): CheckResult | undefined {
  if (!body.trim() || Buffer.byteLength(body) > proofLimit || body.includes('\0')) return { kind: 'limit' };
  const plain = maskLeanCommentsAndStrings(body);
  const offset = plain.search(restricted);
  if (offset !== -1) return { kind: 'restricted', line: plain.slice(0, offset).split('\n').length };
}

export function interpret(
  lesson: Lesson,
  code: ReturnType<typeof submission>,
  result: MathematicsSandboxCommandResult,
): CheckResult {
  if (result.timedOut) return { kind: 'timeout' };
  if (!result.started || result.aborted || result.signal || (result.exitCode !== 0 && result.exitCode !== 1))
    return { kind: 'unavailable' };
  const { messages, raw } = parseLeanDiagnosticOutput(result.stdout);
  if (raw.trim() || result.stderr.trim() || messages.some(m => m.format !== 'lean-json' || m.file !== '<stdin>'))
    return { kind: 'unavailable' };
  const diagnostic = (m: (typeof messages)[number]) => {
    const line =
      m.line && m.line >= code.firstLine && m.line < code.reportLine - 1 ? m.line - code.firstLine + 1 : undefined;
    return { line, text: m.message };
  };
  const errors = messages.filter(m => m.severity === 'error');
  if (errors.some(m => !m.line || m.line < code.firstLine - 1)) return { kind: 'unavailable' };
  if (errors.length) {
    const faults = errors.filter(m => !m.goalText);
    if (faults.length) return { kind: 'error', messages: faults.map(diagnostic) };
    return { kind: 'goals', messages: errors.map(m => ({ text: m.goalText! })) };
  }
  // Lean can exit successfully for a proof containing a hole. Require the actual theorem's axiom report.
  const reports = messages.filter(m => m.line === code.reportLine && m.severity === 'info');
  const prefix = "'SetSteps." + lesson.name + "' depends on axioms: [";
  const report = reports[0]?.message;
  if (result.exitCode || reports.length !== 1 || !report?.startsWith(prefix) || !report.endsWith(']'))
    return { kind: 'unavailable' };
  const axioms = report.slice(prefix.length, -1).split(', ');
  if (axioms.some(name => !standardAxioms.has(name))) return { kind: 'error', messages: [{ text: report }] };
  return { kind: 'complete', axioms, notes: messages.filter(m => m !== reports[0]).map(diagnostic) };
}

export function prepareChecker(project: string) {
  const config = ['lean-toolchain', 'lakefile.toml', 'lake-manifest.json'];
  const manifest = JSON.parse(fs.readFileSync(path.join(project, 'lake-manifest.json'), 'utf8'));
  if (
    fs.readFileSync(path.join(project, 'lean-toolchain'), 'utf8').trim() !== toolchain ||
    !manifest.packages.some((p: { name: string; rev: string }) => p.name === 'mathlib' && p.rev === mathlib)
  )
    throw new Error('Use the supplied Lean 4.37.1 project and pinned Mathlib revision.');
  const packages = fs.realpathSync(path.join(project, '.lake', 'packages'));
  if (!fs.existsSync(path.join(packages, 'mathlib/.lake/build/lib/lean/Mathlib/Data/Set/Basic.olean')))
    throw new Error('Run lake exe cache get in the prepared project first.');

  return async (lesson: Lesson, body: string, signal?: AbortSignal): Promise<CheckResult> => {
    const normalized = body.replace(/\r\n?/g, '\n');
    const issue = validateBody(normalized);
    if (issue) return issue;
    const code = submission(lesson, normalized);
    const checkoutRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'set-proof-'));
    try {
      for (const file of config) fs.copyFileSync(path.join(project, file), path.join(checkoutRoot, file));
      const result = await runMathematicsSandboxedCommand({
        checkoutRoot,
        lakePackagesPath: packages,
        command: 'lake',
        args: ['env', 'lean', '--json', '--stdin', '-j1', '-M4096', '-T400000'],
        env: { ...process.env, DEEPSCIENTIST_MATH_SANDBOX_BACKEND: 'bwrap' },
        stdin: code.check,
        timeoutMs: 12000,
        outputLimit: 32768,
        signal,
      });
      return interpret(lesson, code, result);
    } finally {
      fs.rmSync(checkoutRoot, { recursive: true, force: true });
    }
  };
}
