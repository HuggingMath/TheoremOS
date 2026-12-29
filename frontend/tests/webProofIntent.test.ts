import { describe, expect, it } from 'vitest';
import { readTex } from '../scripts/first-review/texProof';
import { repairSample, reviewChain, revisedSource } from '../scripts/first-review/chainRepair';
import { recheckSample, type RecheckInput } from '../scripts/first-review/chainRecheck';
import { textDigest } from '../scripts/first-review/paperPeer';
import {
  compareIntent,
  intentExample,
  intentReport,
  movedSample,
  readIntent,
  relaxedSample,
  saveIntent,
  type Intent,
} from '../scripts/first-review/proofIntent';
const zh = (s: string) => s,
  en = (_: string, s: string) => s;
const prior = intentExample();
const moved = (s: string) => '\uFEFF% 移动\r\n' + s.replaceAll('\n', '\r\n');
const theorem = recheckSample.slice(recheckSample.indexOf('\\begin{theorem}'));
const preview = (s: string, intent = prior) => compareIntent(intent, s, zh);
function local(request: RecheckInput | null): Intent {
  const review = reviewChain(readTex(repairSample).reading!, [4]);
  return { review, choice: { required: review.required, request, audience: 'graduate' } };
}
function endpoint(request: RecheckInput | null): Intent {
  return { review: prior.review, choice: { ...prior.choice, request } };
}
const omitted = local({ kind: 'omitted' });
const fixed = revisedSource(omitted.review)!;
const withGap = (source: string) => source.replace('gives $2x\\leq 6', 'gives $2x<6');

describe('private proof intent', () => {
  it('roundtrips source and choices without storing an earlier verdict', async () => {
    const text = await saveIntent(prior);
    expect(Object.keys(JSON.parse(text).intent)).toEqual([
      'version',
      'source',
      'which',
      'required',
      'request',
      'audience',
    ]);
    const decoded = await readIntent('\uFEFF' + text);
    expect(decoded.choice).toEqual(prior.choice);
    expect(await saveIntent(decoded)).toBe(text);
  });
  it('rejects a damaged source or changed audience', async () => {
    const text = await saveIntent(prior);
    await expect(readIntent(text.replace('expert', 'graduate'))).rejects.toThrow();
    await expect(readIntent(text.replace('s > -1', 's > 0'))).rejects.toThrow();
  });
  it('rejects an injected decision and a feedback record', async () => {
    const parsed = JSON.parse(await saveIntent(prior));
    parsed.intent.request.outcome = 'supported';
    await expect(readIntent(JSON.stringify(parsed))).rejects.toThrow();
    await expect(readIntent('{"version":"theoremos.recheck.1"}')).rejects.toThrow();
  });
  it('validates old checkpoints, references and variable names even with a fresh checksum', async () => {
    const base = JSON.parse(await saveIntent(prior)).intent;
    for (const change of [
      { which: 9 },
      { required: [1] },
      { required: [3, 3] },
      { request: { ...base.request, start: 44 } },
      { request: { ...base.request, also: 33 } },
      { request: { ...base.request, mapping: { u: 'z' } } },
      { request: { kind: 'lines', lines: [3] } },
    ]) {
      const intent = { ...base, ...change };
      await expect(
        readIntent(JSON.stringify({ intent, digest: await textDigest(JSON.stringify(intent)) })),
      ).rejects.toThrow();
    }
  });
});
describe('relocating the author’s choices', () => {
  it('rebinds both offsets and passage number after an unrelated proof, comments and CRLF', async () => {
    const s = moved(movedSample),
      v = preview(s, await readIntent(await saveIntent(prior)));
    expect(v).toMatchObject({
      which: 1,
      status: 'conditional',
      choice: {
        required: [3],
        audience: 'expert',
        request: {
          kind: 'lemma',
          start: s.indexOf('\\begin{lemma}[Lemma'),
          also: s.indexOf('s > -1'),
          mapping: { u: 's' },
        },
      },
    });
    expect(v.result?.record).toMatchObject({
      passage: 2,
      chain: 'complete',
      point: 'excluded',
      at: { line: 17, column: 11 },
      also: { line: 9, column: 33 },
      source: { line: 10, column: 1 },
    });
  });
  it('retains only the required steps when saved without a challenge', () => {
    const v = preview(movedSample, endpoint(null));
    expect(v.status).toBe('pending');
    expect(v.choice?.request).toBeNull();
    expect(v.choice?.required).toEqual([3]);
  });
  it('binds the earlier condition alone to its new position', () => {
    const v = preview(movedSample, endpoint({ kind: 'context', start: 32 }));
    expect(v.choice?.request).toEqual({ kind: 'context', start: movedSample.indexOf('s > -1') });
    expect(v.result?.record.outcome).toBe('conditional');
  });
  it('preserves a typed restriction as conditional', () => {
    const v = preview(movedSample, endpoint({ kind: 'typed', text: 's > -1' }));
    expect(v.status).toBe('conditional');
    expect(v.result?.record.source).toBeNull();
  });
  it('rechecks an extra premise in the proof itself', () => {
    const v = preview(moved(repairSample), local({ kind: 'lines', lines: [3] }));
    expect(v.result?.record).toMatchObject({
      outcome: 'supported',
      chain: 'complete',
      evidence: [{ line: 7, column: 3 }],
    });
  });
  it('preserves intentional omission and the named reader only when supported', () => {
    expect(preview(moved(repairSample), omitted)).toMatchObject({
      status: 'verified',
      audience: '研究生',
      result: { record: { outcome: 'omitted' } },
    });
    expect(preview(movedSample, endpoint({ kind: 'omitted' }))).toMatchObject({
      status: 'pending',
      result: { record: { outcome: 'stands' } },
    });
  });
  it('can re-save a matching passage and then move it back', async () => {
    const v = preview(movedSample);
    const updated = {
      review: reviewChain(readTex(movedSample, v.which).reading!, v.choice!.required),
      choice: v.choice!,
    };
    expect(preview(recheckSample, await readIntent(await saveIntent(updated))).choice).toEqual(prior.choice);
  });
  it('keeps the same mathematical decision in both languages', () => {
    const v = preview(movedSample),
      e = compareIntent(prior, movedSample, en);
    expect(e.result?.record).toEqual(v.result?.record);
    expect(intentReport(e, en)).toContain('u → s');
    expect(intentReport(e, en)).not.toMatch(/[\u4e00-\u9fff]/u);
  });
});
describe('changes that need the author', () => {
  it('shows the endpoint witness for the new assumption separately from the unchanged goal', () => {
    const v = preview(relaxedSample),
      report = intentReport(v, zh);
    expect(v.status).toBe('changed');
    expect(v.choice).toBeUndefined();
    expect(v.result).toBeUndefined();
    for (const s of ['L1:33 s > -1 → L8:33 s ≥ -1', 'L16:11', '0 > 0', '-1 ≥ -1', '新稿题设对目标 · 结论成立'])
      expect(report).toContain(s);
  });
  it('lets the author keep the protected row while reopening its evidence', () => {
    expect(preview(relaxedSample).checkpoints).toEqual({ required: [3], audience: 'expert', request: null });
    expect(preview(movedSample.replace('1+s>0', '1+s>1')).checkpoints).toBeUndefined();
  });
  it('tries the edited lemma separately with its new side condition', () => {
    const v = preview(movedSample.replace('u > -1', 'u > 0'));
    expect(v.result).toBeUndefined();
    expect(v.notes.join(' ')).toContain('s > 0 · 缺少依据');
    expect(v.notes.join(' ')).toContain('s = -1/2');
  });
  it('does not turn a stronger replacement into the author’s selection', () => {
    const v = preview(movedSample.replace('s > -1', 's > 0'));
    expect(v.choice).toBeUndefined();
    expect(v.notes.join(' ')).toContain('在补充条件下');
  });
  it('requires a new choice when the same assumption is repeated', () => {
    const v = preview('Assume $s > -1$.\n' + movedSample);
    expect(v.status).toBe('changed');
    expect(v.choice).toBeUndefined();
  });
  it('recognizes changed scope with identical formulas', () => {
    for (const s of [
      movedSample.replace('Throughout this section', 'In this example only'),
      movedSample.replace(theorem, '\\section{Next}\n' + theorem),
    ]) {
      expect(preview(s).choice).toBeUndefined();
      expect(preview(s).rows.find(r => r.label === '前文措辞')?.changed).toBe(true);
      expect(preview(s, endpoint({ kind: 'typed', text: 's > -1' })).choice).toBeUndefined();
    }
  });
  it('blocks reuse after a lemma condition, conclusion or label changes', () => {
    for (const s of [
      movedSample.replace('u > -1', 'u > 0'),
      movedSample.replace('1+u > 0', '1+u > 1'),
      movedSample.replace('lem:positive', 'lem:other'),
    ]) {
      const v = preview(s);
      expect(v.status).toBe('changed');
      expect(v.choice).toBeUndefined();
      expect(v.rows.find(r => r.label.includes('u → s'))?.changed).toBe(true);
    }
  });
  it('shows but does not approve an edited premise with a unique goal', () => {
    const v = preview(movedSample.replace('s\\leq 1', 's\\leq 2'));
    expect(v.status).toBe('changed');
    expect(v.choice).toBeUndefined();
    expect(v.rows.find(x => x.label === '定理陈述')?.after).toContain('leq 2');
  });
  it('requires the selected strict step even when the edited proof closes', () => {
    const v = preview(movedSample.replace('1+s>0', '1+s\\geq 0'));
    expect(v.status).toBe('changed');
    expect(v.choice).toBeUndefined();
    expect(v.current).toContain('各步成立');
    expect(v.rows.some(r => r.label === '前文条件')).toBe(false);
    expect(v.rows.find(x => x.label === '必须经过')?.changed).toBe(true);
  });
  it('stops on repeated statements in either draft', () => {
    expect(preview(movedSample + '\n' + theorem).status).toBe('ambiguous');
    const review = reviewChain(readTex(recheckSample + '\n' + theorem).reading!, [3]);
    expect(preview(recheckSample, { review, choice: prior.choice }).status).toBe('ambiguous');
  });
  it('isolates missing proofs and unsupported passages', () => {
    expect(preview(repairSample).status).toBe('missing');
    expect(preview(movedSample.replace('1+s>0', 's^2>0')).status).toBe('unreadable');
  });
  it('recognizes a fixed reference without replaying the old objection', () => {
    const v = preview(fixed, omitted);
    expect(v.status).toBe('fixed');
    expect(v.choice?.request).toBeNull();
    expect(v.result).toBeUndefined();
  });
  it('never moves the challenge to a different first issue', () => {
    const v = preview(withGap(fixed), omitted);
    expect(v.status).toBe('different');
    expect(v.current).toContain('L15:34');
    expect(v.choice).toBeUndefined();
    expect(v.result).toBeUndefined();
  });
  it('rechecks downstream statements after the old step is supported', () => {
    const v = preview(withGap(repairSample), omitted);
    expect(v.status).toBe('changed');
    expect(v.result?.record).toMatchObject({ outcome: 'omitted', chain: 'pending', next: { line: 15, column: 34 } });
    expect(v.choice).toBeUndefined();
  });
});
