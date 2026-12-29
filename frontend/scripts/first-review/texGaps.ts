import { decide, forwardBounds } from './affine';
import { factLines, minimalAdditions, type Judgment } from './argument';
import { applyChanges } from './fixedMesh';
import type { Translate } from './frame';
import { locationText, readTex, siteOf, type Reading, type Proposal } from './texProof';

export function explainOmission(r: Reading, row: Judgment) {
  const site = siteOf(r, row.step.line);
  if (!site.cue || row.status !== 'valid' || !row.evidence) return;
  const { given, goals, names } = row.evidence;
  const available = factLines(r.audit.draft).filter(f => given.includes(f.claim));
  const proofs = goals.map(goal => {
    const ids = minimalAdditions([], available, [goal], names);
    const used = available.filter(f => ids.includes(f.line)).map(f => f.claim);
    return { goal: goal.text, ids, bounds: forwardBounds(used, goal, names) };
  });
  return { direct: proofs.every(p => p.ids.length <= 1), proofs };
}
export type Explanation = NonNullable<ReturnType<typeof explainOmission>>;
export function noteLabel(note: Explanation, t: Translate) {
  return note.direct ? t('可直接推出', 'Direct inference') : t('可展开推导', 'Optional derivation');
}
export function explanationText(note: Explanation, t: Translate) {
  if (note.proofs.some(p => p.bounds.length === 2))
    return t(
      '分别核对等式的两个方向。两边的界同时成立，就得到等号。',
      'Check the two directions separately. Together, the bounds give equality.',
    );
  if (note.direct)
    return t(
      '每个结论至多用一条依据，原句可以保留。',
      'Each conclusion needs at most one line. You can keep the sentence.',
    );
  if (note.proofs.every(p => p.bounds.every(b => b.equality)))
    return t(
      '这一步成立。把等式移项后，按下列倍数相加。',
      'This step holds. Rearrange the equations and add the indicated multiples.',
    );
  return t(
    '这一步成立。将所需各式整理为同向不等式，按下列倍数相加。',
    'This step holds. Orient the bounds in the same direction and add the indicated multiples.',
  );
}
export function reasoning(r: Reading, note: Explanation, t: Translate) {
  return note.proofs
    .map(({ ids, bounds, goal }) => {
      const lines: string[] = [];
      for (const [i, { parts, sum }] of bounds.entries()) {
        if (bounds.length === 2) lines.push(goal.replace('=', i ? '≥' : '≤'));
        if (!parts.length) continue;
        for (const { index, factor, bound } of parts) {
          const label = locationText(siteOf(r, ids[index]!));
          lines.push(label + '   ' + (factor === '1' ? bound : factor + ' × (' + bound + ')'));
        }
        if (parts.length > 1) lines.push(t('相加得到  ', 'Sum  ') + sum);
      }
      lines.push('⇒  ' + goal);
      return lines.join('\n');
    })
    .join('\n\n');
}

// Write the actual addition, before cancellation. That way the inserted line
// still explains the step when the simplified sum equals the original goal.
function addition(bound: Explanation['proofs'][number]['bounds'][number]) {
  function side(key: 'left' | 'right') {
    const terms = bound.parts.map(part => part[key].replaceAll('−', '-').replaceAll(' ', '')).filter(s => s !== '0');
    return terms.map((s, i) => (i && !s.startsWith('-') ? '+' + s : s)).join('') || '0';
  }
  return side('left') + (bound.equality ? ' = ' : bound.strict ? ' < ' : ' \\leq ') + side('right');
}

export function expandOmission(r: Reading, row: Judgment, note = explainOmission(r, row)): Proposal | undefined {
  const { step } = row;
  const site = siteOf(r, step.line);
  const cue = site.cue;
  if (!cue || !note || note.direct || note.proofs.length !== 1 || r.audit.first) return;
  const { ids, bounds } = note.proofs[0]!;
  if (bounds.length !== 1 || site.refs.some(ref => ref.end > cue.end || ref.end <= cue.start)) return;
  const before = r.source.slice(cue.start, cue.end);
  if (before.includes('%')) return;
  const bound = bounds[0]!;
  const math = '$' + addition(bound) + '$';
  const labels = ids.map(id => siteOf(r, id).label);
  const refs = site.refs.length
    ? site.refs.map(ref => '\\' + ref.style + '{' + ref.key + '}')
    : labels.every(Boolean)
      ? [...new Set(labels)].map(key => '(\\ref{' + key + '})')
      : [];
  const en = cue.language === 'en';
  const list =
    refs.length < 2
      ? refs.join('')
      : refs.slice(0, -1).join(', ') + (refs.length === 2 ? ' and ' : ', and ') + refs.at(-1);
  const prefix = en
    ? refs.length
      ? 'Combining ' + list + ', we obtain '
      : bound.equality
        ? 'Combining the equations, we obtain '
        : 'Combining the bounds, we obtain '
    : refs.length
      ? '合并式' + refs.join('、') + '，得到'
      : '合并各式，得到';
  const space = /\s/u.test(r.source[cue.end] ?? '') ? '' : ' ';
  const suffix = en
    ? cue.closing
      ? '. The claim follows.'
      : (bound.equality ? '. This equality gives' : '. This bound gives') + space
    : cue.closing
      ? '。结论得证。'
      : '。由此式可得';
  const after = prefix + math + suffix;
  const change = { start: cue.start, before, after };
  const next = readTex(applyChanges(r.source, [change]), r.which).reading;
  if (!next || next.audit.first || next.audit.rows.length !== r.audit.rows.length + 1) return;
  // The only new formula must follow from the displayed minimum set, and it
  // alone must imply the old claim. Do not rely on implicit extra hypotheses.
  const bridge = next.audit.rows.find(v => v.step.line === step.line);
  const restored = next.audit.rows.find(v => v.step.line === step.line + 1);
  if (!bridge || !restored || restored.step.refs.length !== 1 || restored.step.refs[0] !== step.line) return;
  const used = factLines(r.audit.draft)
    .filter(f => ids.includes(f.line))
    .map(f => f.claim);
  if (decide(used, bridge.step.goals).status !== 'valid' || decide(bridge.step.goals, step.goals).status !== 'valid')
    return;
  const remaining = next.sites.filter((_, i) => i !== step.line - 1);
  if (
    remaining.length !== r.sites.length ||
    remaining.some((s, i) => s.text !== r.sites[i]!.text || s.label !== r.sites[i]!.label)
  )
    return;
  return { point: cue, change, next };
}
