import { describe, expect, it } from 'vitest';
import { gapExample } from '../scripts/first-review/gapExamples';
import { exampleTex } from '../scripts/first-review/texExamples';
import { proposeTex, readTex, readManuscript, siteOf, locationText } from '../scripts/first-review/texProof';
import { explainOmission, expandOmission } from '../scripts/first-review/texGaps';
import { texCertificate, texReport } from '../scripts/first-review/texEvidence';
import { issuesOnly, concerns } from '../scripts/first-review/texIssues';
import {
  audiences,
  authorDecision,
  counts,
  preference,
  saveDecisions,
  loadDecisions,
  readerProof,
  editProposal,
  editedText,
  type Decision,
} from '../scripts/first-review/texAuthor';
const cn = (s: string) => s;
const en = (_: string, s: string) => s;
const doc = readManuscript(gapExample);
const [first, direct, gap, endpoint, oneSided] = doc.passages.map(d => d.reading!) as [R, R, R, R, R];
type R = NonNullable<ReturnType<typeof readTex>['reading']>;
const initial = first.audit.rows[0]!;
const note = explainOmission(first, initial)!;
const proposal = expandOmission(first, initial)!;
const choice = authorDecision('intentional', 'wording', 0, initial.step.line, proposal.point, 'graduate');
const reject = authorDecision(
  'decline',
  'citation',
  2,
  gap.audit.first!.step.line,
  proposeTex(gap, gap.audit.first!)!.point,
  'expert',
);
const fragment = (a: string, b: string) => '\\begin{lemma}' + a + '\\end{lemma}\n\\begin{proof}' + b + '\\end{proof}';
const prefs = (entries: Decision[]) => ({ audience: 'graduate' as const, entries });

describe('whole-manuscript concerns', () => {
  it('reports missing citations, faulty steps and false statements once each', () => {
    expect(concerns(doc, cn).map(f => [f.kind, f.which, locationText(f.at)])).toEqual([
      ['citation', 2, 'L38:3'],
      ['step', 3, 'L47:11'],
      ['theorem', 4, 'L52:2'],
    ]);
    const md = issuesOnly(doc, cn);
    for (const text of ['只用所引各式', 'L31:3', '等待前步', 's = -1', '0 > 0  假', '末行成立', 's = -2', '-1/2 ≥ 0'])
      expect(md).toContain(text);
    expect(md).not.toMatch(/可展开|建议|省略句|L15:|L23:|Combining/);
    expect(issuesOnly(doc, en)).toContain('Counterexample to the claim');
  });
  it('keeps a false conclusion even when a bad intermediate step blocks its closing line', () => {
    const d = readManuscript(fragment('If $x>=0$, then $x>0$.', 'Clearly, $x>1$.'));
    expect(concerns(d, cn).map(i => i.kind)).toEqual(['theorem', 'step']);
  });
  it('lists conflicting assumptions independently of dependent lines', () => {
    const d = readManuscript(fragment('If $x>1$ and $x<=0$, then $x=2$.', 'Clearly, the result follows.'));
    expect(concerns(d, en).map(i => i.kind)).toEqual(['premises']);
    expect(issuesOnly(d, en)).toContain('x > 1');
  });
  it('retains unpaired statements and unsupported comparisons without suppressing other proofs', () => {
    const d = readManuscript(
      '\\begin{theorem}$x=x$\\end{theorem}\n' + fragment('$x=x$', '$x^2=1$') + '\n' + gapExample,
    );
    expect(concerns(d, cn).map(i => i.kind)).toEqual(['manual', 'manual', 'citation', 'step', 'theorem']);
    expect(issuesOnly(d, cn)).not.toContain('未发现');
  });
  it('avoids an all-clear on a file without any proof', () => {
    for (const s of ['', 'Proof omitted.', '\\begin{proof}Clearly,', 'a'.repeat(32001)]) {
      expect(issuesOnly(readManuscript(s), en)).toContain('Manual review 1');
    }
  });
  it('uses the previous extraction rules on older files', () => {
    for (const raw of [gapExample, exampleTex])
      for (const [i, d] of readManuscript(raw).passages.entries()) {
        expect(d).toEqual(readTex(raw, i));
        expect(texCertificate(d.reading!)).toEqual(texCertificate(readTex(raw, i).reading!));
      }
  });
  it('keeps a clean report short and free of writing advice', () => {
    const text = issuesOnly(
      readManuscript(fragment('If $x+y<=4$ and $y>=1$, then $x<=3$.', 'Clearly, the claim follows.')),
      en,
    );
    expect(text).toContain('No mathematical or citation issues');
    expect(text).not.toContain('Clearly');
  });
});

describe('reader settings and choices', () => {
  it('changes the explanation without changing the proof obligations', () => {
    const cert = texCertificate(first);
    const levels = audiences.map(a => readerProof(first, note, a, cn));
    expect(levels[0]).toBe('L9:3, L10:3  ⇒  x ≤ 3');
    expect(levels[1]).toContain('3 ×');
    expect(levels[2]).toContain('−3y ≤ -3');
    for (const audience of audiences) {
      const report = texReport(first, cn, { audience, entries: [] });
      expect(report.includes('可选替换')).toBe(audience !== 'expert');
      expect(texCertificate(first)).toBe(cert);
    }
  });
  it('never turns editorial rejection into a proof decision', () => {
    const md = texReport(gap, cn, prefs([reject]));
    expect(md).toContain('引用不足');
    expect(md).toContain('13/4');
    expect(md).not.toContain('建议在此修改');
    expect(issuesOnly(doc, cn)).toContain('L38:3');
    expect(texCertificate(gap)).not.toContain('theorem manuscript');
  });
  it('silences only the selected cue and explicitly restores it', () => {
    expect(preference(first, initial, [choice])).toBe('intentional');
    expect(preference(direct, direct.audit.rows[0]!, [choice])).toBeUndefined();
    const hidden = texReport(first, cn, prefs([choice]));
    expect(hidden).toContain('有意省略');
    expect(hidden).not.toContain('可选替换');
    expect(texReport(first, en, prefs([choice, { ...choice, action: 'restore' }]))).toContain('Optional replacement');
  });
  it('does not permit a stale intentional mark to silence a counterexample or missing citation', () => {
    for (const r of [gap, endpoint, oneSided]) {
      const row = r.audit.first!;
      expect(preference(r, row, [{ ...choice, passage: r.which + 1, step: row.step.line }])).toBeUndefined();
    }
  });
  it('preserves a choice across unrelated edits, invalidates it on changes to the proof or full text', () => {
    const other = { ...reject, action: 'accept' as const };
    expect(preference(first, initial, [choice, other])).toBe('intentional');
    expect(preference(first, initial, [choice, { ...choice, action: 'manual' }])).toBeUndefined();
    expect(
      preference(first, initial, [choice, { ...other, kind: 'source', action: 'manual', step: 0 }]),
    ).toBeUndefined();
  });
  it('tracks different actions without classifying restorations as acceptance', () => {
    expect(
      counts([
        choice,
        reject,
        { ...choice, action: 'restore' },
        { ...reject, action: 'accept' },
        { ...choice, action: 'manual' },
      ]),
    ).toEqual({ accept: 1, manual: 1, decline: 1, intentional: 1, restore: 1 });
  });
  it('keeps the strict bound and separates both sides of a squeeze for beginners', () => {
    const s = readTex(fragment('If $x+y<4$ and $y>=1$, then $x<3$.', 'Clearly, the result follows.')).reading!;
    expect(readerProof(s, explainOmission(s, s.audit.rows[0]!)!, 'beginner', en)).toContain('A strict inequality');
    const eq = readTex(fragment('If $x<=3$ and $x>=3$, then $x=3$.', '显然可得结论。')).reading!;
    expect(readerProof(eq, explainOmission(eq, eq.audit.rows[0]!)!, 'beginner', cn)).toContain('分别证明 x ≥ 3');
  });
});

describe('revision and private local record', () => {
  it('round-trips author preferences without a copy of the manuscript', async () => {
    const data = prefs([choice, reject]);
    const json = await saveDecisions(gapExample, data);
    expect(json).not.toMatch(/Clearly|begin|eq:mix|Weighted|2x\+3y/);
    expect(await loadDecisions(gapExample, json)).toEqual(data);
    expect(await saveDecisions(gapExample, data)).toEqual(json);
    await expect(loadDecisions(gapExample + ' ', json)).rejects.toThrow('revision');
    await expect(loadDecisions(gapExample.replaceAll('\n', '\r\n'), json)).rejects.toThrow('revision');
  });
  it('rejects foreign schemas, forged flags and broken locations', async () => {
    const saved = JSON.parse(await saveDecisions(gapExample, prefs([choice])));
    for (const data of [
      { ...saved, format: 'other' },
      { ...saved, source: 'test' },
      { ...saved, audience: 'unknown' },
      ...[
        { kind: 'citation' },
        { action: 'hidden' },
        { step: 0 },
        { passage: -1 },
        { line: 0 },
        { column: 2.3 },
        { status: 'valid' },
      ].map(p => ({ ...saved, entries: [{ ...choice, ...p }] })),
    ])
      await expect(loadDecisions(gapExample, JSON.stringify(data))).rejects.toThrow();
  });
  it('accepts a mathematically sufficient shorter edit while preserving other passages', () => {
    const custom = proposal.change.after.replace('2x+3y-3y', '2x').replace('9-3', '6');
    const next = editProposal(first, initial, proposal, custom)!;
    expect(next.source).toBe(gapExample.replace(proposal.change.before, custom));
    expect(next.audit.first).toBeUndefined();
    expect(next.audit.rows.at(-1)!.step.refs).toEqual([3]);
    expect(concerns(readManuscript(next.source), cn)).toHaveLength(3);
  });
  it('blocks edits that drop a citation, shift the proof boundary, or break the inference', () => {
    const after = proposal.change.after;
    for (const s of [
      '',
      after.replace('9-3', '9-4'),
      after.replace('9-3', '9-2'),
      after.replace('(\\ref{eq:lower})', ''),
      after + '\\end{proof}',
      after + '\0',
      proposal.change.before,
    ])
      expect(editProposal(first, initial, proposal, s)).toBeUndefined();
  });
  it('rechecks manual corrections of a strict comparison and citation', () => {
    const p = proposeTex(endpoint, endpoint.audit.first!)!;
    expect(editProposal(endpoint, endpoint.audit.first!, p, '\\ge ')?.audit.first).toBeUndefined();
    expect(editProposal(endpoint, endpoint.audit.first!, p, '<')).toBeUndefined();
    expect(editProposal(endpoint, endpoint.audit.first!, p, '+1\\geq ')).toBeUndefined();
    const add = proposeTex(gap, gap.audit.first!)!;
    expect(editProposal(gap, gap.audit.first!, add, ', \\ref{eq:base}')).toBeDefined();
    expect(editProposal(gap, gap.audit.first!, add, ', \\ref{eq:sum}')).toBeUndefined();
  });
  it('preserves BOM and unrelated mixed line endings on full-text editing', () => {
    const s = '\ufeffa\r\nb\nc\rd';
    expect(editedText(s, '\ufeffa\nb\nc\nd')).toBe(s);
    expect(editedText(s, '\ufeffa\nB\nc\nd')).toBe(s.replace('b', 'B'));
    expect(editedText(s, '\ufeffa\nb\nc\nd\ne')).toBe(s + '\r\ne');
  });
  it('can suppress one of two identical phrases in the same proof', () => {
    const r = readTex(fragment('If $x<=1$, then $2x<=2$.', 'Clearly, $x<=1$. Clearly, $2x<=2$.')).reading!;
    const row = r.audit.rows[0]!;
    const selected = authorDecision('intentional', 'wording', 0, row.step.line, siteOf(r, row.step.line), 'expert');
    expect(preference(r, row, [selected])).toBe('intentional');
    expect(preference(r, r.audit.rows[1]!, [selected])).toBeUndefined();
  });
});
