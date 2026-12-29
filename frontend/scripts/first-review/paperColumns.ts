import { compareChain } from './columnAlgebra';
import { unread, type Finding, type Span, type Words } from './paperTex';

export const columnSample = String.raw`% Dinh & Ip, Theorem 3.4. Recurrence (23) is the cited premise.
For $j=1$, $a_{i,1}=i=1\cdot(i-1+1)$.
Assume $a_{i,j}=j(i-j+1)$ for $i\geq j$ with $j\geq 1$.
For $l\geq j+2$ we have
\[
a_{j+1,j+1}=j+1=(j+1)\cdot 1;
\qquad
a_{l,j+1}=1+a_{l-1,j+1}+a_{l-1,j}-a_{l-2,j}
=1+a_{l-1,j+1}+j(l-j)-j(l-j-1)
=1+j+a_{l-1,j+1}.
\]
Induction on $l\geq j+1$ gives $a_{l,j+1}=(j+1)(l-j)$.`;

const stepTitle: Words = ['递推与代入', 'Recurrence and substitution'];
const baseTitle: Words = ['对角线起点', 'Diagonal base case'];
const finalTitle: Words = ['归纳结论', 'Induction conclusion'];

export function columnReview(spans: Span[]) {
  const findings: Finding[] = [];
  const conditions: Span[] = [];
  const facts = new Map<string, Span>();
  const before = (...names: string[]) => names.flatMap(k => facts.get(k) ?? []);
  const keep = (name: string, s: Span) => {
    facts.set(name, s);
    conditions.push(s);
  };
  const supported = (at: Span, title: Words, reason: Words, uses: Span[], lemma: string) =>
    findings.push({ at, title, status: 'supported', reason, uses, lemma });
  for (const at of spans) {
    const f = at.formula;
    if (['j=1', 'i≥j', 'j≥1', 'i≥j≥1', 'a_{i,j}=j(i-j+1)', 'j'].includes(f)) {
      keep(f, at);
      if (f === 'i≥j≥1') {
        facts.set('i≥j', at);
        facts.set('j≥1', at);
      }
      continue;
    }
    if (/^l≥j(?:\+\d+)?$/u.test(f)) {
      keep('range', at);
      continue;
    }
    if (/^a_\{i,1\}=i(?:=1\*?\(i-1\+1\))?$/u.test(f)) {
      supported(
        at,
        ['第一列', 'First column'],
        ['式 (23) 给出 aᵢ₁ = i，代入 j = 1 成立。', 'Equation (23) gives the claimed value i at j = 1.'],
        before('j=1'),
        'exponents',
      );
      facts.set('first', at);
      continue;
    }
    if (/^a_\{j\+1,j\+1\}=j\+1(?:=\(j\+1\)\*?1)?$/u.test(f)) {
      supported(
        at,
        baseTitle,
        [
          '式 (23) 规定 aₙₙ = n。取 n = j+1，这一行单独给出新列的第一项。',
          'Use the boundary aₙₙ = n in (23) at n = j+1. This starts the new column.',
        ],
        before('j≥1'),
        'exponents',
      );
      facts.set('base', at);
      continue;
    }
    if (!f.startsWith('a_{l,j+1}=')) {
      findings.push(unread(at));
      continue;
    }
    const rhs = f.slice(f.indexOf('=') + 1);
    if (rhs.includes('a_{l,j+1}')) {
      findings.push(unread(at));
      continue;
    }
    const chain = rhs.includes('a_{');
    const range = facts.get('range');
    if (!chain) {
      const uses = before('base', 'step', 'range');
      const result = compareChain(f, true);
      if (!result) {
        findings.push(unread(at));
        continue;
      }
      if (result.witness) {
        findings.push({
          at,
          status: 'counterexample',
          title: finalTitle,
          uses,
          reason: [result.witness, result.witness],
        });
      } else if (!facts.has('step') || !facts.has('base') || range?.formula !== 'l≥j+1') {
        findings.push({
          at,
          status: 'gap',
          title: finalTitle,
          uses,
          reason: [
            '需要对角线初值、可用的递推步，以及结论范围 l ≥ j+1。',
            'Supply a diagonal base, a justified step and the conclusion range l ≥ j+1.',
          ],
        });
      } else
        supported(
          at,
          finalTitle,
          [
            '从第 j+1 行起，每前进一行就增加 j+1。由初值 j+1 得到 (j+1)(l−j)。',
            'Start at row j+1 with value j+1. Each row adds j+1, giving (j+1)(l−j).',
          ],
          uses,
          'exponents',
        );
      continue;
    }
    facts.delete('step');
    const keys = ['j≥1', 'i≥j', 'a_{i,j}=j(i-j+1)', 'range'];
    const uses = [...new Set(before(...keys))];
    if (keys.some(k => !facts.has(k))) {
      const missing = keys
        .filter(k => !facts.has(k))
        .map(k => (k === 'range' ? 'l ≥ j+2' : k))
        .join(', ');
      findings.push({
        at,
        status: 'gap',
        title: stepTitle,
        uses,
        reason: ['请补明归纳假设或范围 ' + missing, 'State the induction hypothesis or range ' + missing],
      });
      continue;
    }
    if (range && range.formula !== 'l≥j+2') {
      const tooEarly = ['l≥j', 'l≥j+0', 'l≥j+1'].includes(range.formula);
      const witness: Words = tooEarly
        ? [
            'j = 1、l = 2 时，a_{l−2,j} 变成 a_{0,1}，超出 i ≥ j。l = j+1 由对角线初值处理。',
            'At j = 1, l = 2 the recurrence needs a₀₁, outside i ≥ j. Use the diagonal at l = j+1.',
          ]
        : ['请核对递推起点。第一步要覆盖 l = j+2。', 'Check the starting row. The first step must cover l = j+2.'];
      findings.push({
        at: range,
        status: 'gap',
        title: ['核对递推的下界', 'Check the lower bound'],
        reason: witness,
        direct: tooEarly,
        uses: [at, ...before('base')],
        lemma: 'indices',
        replacement: 'l\\geq j+2',
      });
      continue;
    }
    const result = compareChain(f, false);
    if (!result) {
      findings.push(unread(at));
      continue;
    }
    if (result.step) {
      const title: Words = ['第 ' + result.step + ' 个等号', 'Equality ' + result.step];
      const witness = result.witness;
      findings.push({
        at,
        title,
        uses,
        status: witness ? 'counterexample' : 'gap',
        reason: witness
          ? [
              witness + '。数值由式 (23) 的边界和递推确定。',
              witness + '. Values follow from the boundary and recurrence in (23).',
            ]
          : [
              '等式还用到了前一行的值。请明确这一步归纳假设。',
              'The equality also uses the value in the previous row. State that hypothesis.',
            ],
      });
      continue;
    }
    supported(
      at,
      stepTitle,
      [
        '在式 (23) 取 n = l−2、k = j+1。因 l−2 ≥ j，两个第 j 列的值均可代入。差 j(l−j)−j(l−j−1) 等于 j，上一行的值保留。',
        'Set n = l−2, k = j+1 in (23). Since l−2 ≥ j, both column-j entries are covered. Their difference is j. The preceding row stays symbolic.',
      ],
      uses,
      'indices · difference',
    );
    if (compareChain(f + '=1+j+a_{l-1,j+1}', false)?.step === 0) facts.set('step', at);
  }
  return { findings, conditions };
}
