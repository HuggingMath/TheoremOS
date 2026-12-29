import { inclusionStart, type Lesson } from './sets';
import {
  contradiction,
  counterexample,
  formula,
  manuscriptLimit,
  sentences,
  sides,
  type Sentence,
} from './setSentences';

type Reason = [string, string];
type Rule = { needs: string[]; reason: Reason; term: (...names: string[]) => string };
export type Reading = {
  sentence?: Sentence;
  direction: 'forward' | 'reverse';
  meaning: string;
  reason: Reason;
  from: number[];
  lean: string;
};
export type Issue = {
  sentence?: Sentence;
  reason: Reason;
  suggestion?: string;
  witness?: string[];
};
export type Analysis = { rows: Reading[]; issue?: Issue; body?: string };

const leftPart: Reason = ['差集的成员属于前一个集合。', 'A member of the difference belongs to the first set.'];
const rightPart: Reason = ['差集的成员不属于后一个集合。', 'Membership in the difference excludes the second set.'];
const join: Reason = ['把成员条件和排除条件合在一起。', 'Pair membership with exclusion to form the difference.'];
const exclude: Reason = [
  '若属于这一支，就会落在已排除的并集中。',
  'Membership in this branch would put the element in the excluded union.',
];
const start: Reason = ['任取包含关系左侧的一个元素。', 'Take an arbitrary element of the set on this side.'];
const clash: Reason = [
  '同一元素既属于又不属于同一集合。',
  'The same element would both belong and not belong to this set.',
];
const either: Reason = ['逐一排除并集的两支。', 'Rule out each branch of the union.'];
const eliminate: Reason = [
  '并集中的一支已被排除，只剩另一支。',
  'One branch of the union is excluded, leaving the other.',
];
const injection = (side: 'inl' | 'inr'): Reason =>
  side === 'inl'
    ? ['从左支得到并集的成员关系。', 'Enter the union through its left branch.']
    : ['从右支得到并集的成员关系。', 'Enter the union through its right branch.'];

// Each rule cites only previously written facts. The meaning of a line, including the
// branch of a union, depends on the selected theorem and on the inclusion direction.
function plan(lesson: Lesson, reverse: boolean) {
  const { left, right } = sides(lesson);
  const first = '∈' + (reverse ? right : left);
  const goal = right === '∅' ? contradiction : '∈' + (reverse ? left : right);
  const rules = new Map<string, Rule>();
  function rule(fact: string, needs: string[], reason: Reason, term: Rule['term']) {
    rules.set(fact, { needs, reason, term });
  }
  if (right === '∅') {
    const union = left.startsWith('A∖(B') ? 'B∪A' : 'A∪B';
    const side = union[0] === 'A' ? 'inl' : 'inr';
    rule('∈A', [first], leftPart, h => h + '.1');
    rule('∉' + union, [first], rightPart, h => h + '.2');
    rule('∈' + union, ['∈A'], injection(side), h => 'Or.' + side + ' ' + h);
    rule('∉A', ['∉' + union], exclude, h => 'fun ht => ' + h + ' (Or.' + side + ' ht)');
    rule(goal, ['∉' + union, '∈' + union], clash, (a, b) => a + ' ' + b);
    return { first, goal, rules };
  }
  const third = lesson.name === 'exclude_shared_left';
  const keep = third ? 'B' : 'A',
    remove = third ? 'A' : 'B';
  const union = third ? 'A∪B' : 'A∪C';
  const difference = keep + '∖' + remove;
  const excluded = remove + '∪C';
  const branch = third ? 'inr' : 'inl';
  if (reverse) {
    rule('∈' + difference, [first], leftPart, h => h + '.1');
    rule('∈' + keep, [first], leftPart, h => h + '.1.1');
    rule('∉' + remove, [first], rightPart, h => h + '.1.2');
    rule('∉C', [first], rightPart, h => h + '.2');
    rule('∈' + union, ['∈' + keep], injection(branch), h => 'Or.' + branch + ' ' + h);
    rule('∉' + excluded, ['∉' + remove, '∉C'], either, (a, b) => 'fun ht => Or.elim ht ' + a + ' ' + b);
    rule(goal, ['∈' + union, '∉' + excluded], join, (u, n) => '⟨' + u + ', ' + n + '⟩');
  } else {
    rule('∈' + union, [first], leftPart, h => h + '.1');
    rule('∉' + excluded, [first], rightPart, h => h + '.2');
    rule('∉' + remove, ['∉' + excluded], exclude, h => 'fun ht => ' + h + ' (Or.inl ht)');
    rule('∉C', ['∉' + excluded], exclude, h => 'fun ht => ' + h + ' (Or.inr ht)');
    rule(
      '∈' + keep,
      ['∈' + union, third ? '∉A' : '∉C'],
      eliminate,
      (u, h) => (third ? 'Or.resolve_left ' : 'Or.resolve_right ') + u + ' ' + h,
    );
    rule('∈' + difference, ['∈' + keep, '∉' + remove], join, (a, b) => '⟨' + a + ', ' + b + '⟩');
    rule(goal, ['∈' + keep, '∉' + remove, '∉C'], join, (a, b, c) => '⟨⟨' + a + ', ' + b + '⟩, ' + c + '⟩');
  }
  return { first, goal, rules };
}

function citedRule(fact: string, rules: Map<string, Rule>, known: Map<string, number>): Rule | undefined {
  if (fact === contradiction && rules.has('∉A') && known.has('∉A') && known.has('∈A'))
    return { needs: ['∉A', '∈A'], reason: clash, term: (a, b) => a + ' ' + b };
  const rule = rules.get(fact);
  if (!rule) return;
  // Use an explicitly written intermediate difference in the reverse inclusion.
  for (const key of known.keys()) {
    if (!/^∈[AB]∖[AB]$/u.test(key)) continue;
    if (fact === '∈' + key[1] || fact === '∉' + key[3])
      return { needs: [key], reason: rule.reason, term: h => h + (fact[0] === '∈' ? '.1' : '.2') };
  }
  if (rule.needs.length === 3) {
    const [member, excluded] = rule.needs;
    const inner = member + '∖' + excluded!.slice(1);
    if (known.has(inner)) return { needs: [inner, '∉C'], reason: join, term: (a, b) => '⟨' + a + ', ' + b + '⟩' };
  }
  return rule;
}

function nextMissing(fact: string, rules: Map<string, Rule>, known: Map<string, number>): string {
  const missing = citedRule(fact, rules, known)?.needs.find(key => !known.has(key));
  return missing ? nextMissing(missing, rules, known) : fact;
}

export type Addition = { at: number; text: string };

export function suggestion(raw: string, issue: Issue): Addition | undefined {
  if (!issue.suggestion) return;
  const chinese = /[\u3400-\u9fff]/u.test(raw);
  const text = issue.suggestion === contradiction ? (chinese ? '矛盾' : 'Contradiction') : issue.suggestion;
  return { at: issue.sentence?.start ?? raw.length, text };
}

// Insertions refer to the unchanged source. Every subsequent edit drops them.
export function expandedText(raw: string, additions: Addition[]) {
  let result = raw;
  for (const { at, text } of additions.toReversed()) {
    result =
      result.slice(0, at) +
      (at === raw.length ? '\n' : '') +
      text +
      (/[\u3400-\u9fff]/u.test(raw) ? '。' : '. ') +
      result.slice(at);
  }
  return result;
}

export function review(lesson: Lesson, raw: string, additions: Addition[] = []): Analysis {
  const rows: Reading[] = [];
  if (raw.length > manuscriptLimit)
    return {
      rows,
      issue: { reason: ['请把原稿缩短到 4,000 个字符以内。', 'Keep this exercise within 4,000 characters.'] },
    };
  const parts = sentences(raw);
  for (const { at, text } of additions) {
    const pos = parts.findIndex(s => s.start >= at && !s.supplement);
    const inserted = sentences(text)[0]!;
    parts.splice(pos < 0 ? parts.length : pos, 0, { ...inserted, start: at, supplement: true });
  }
  const known = new Map<string, number>();
  const empty = sides(lesson).right === '∅';
  let direction: Reading['direction'] = 'forward';
  let { first, goal, rules } = plan(lesson, false);
  let variable = 'x';
  let finished = false;
  function stop(reason: Reason, sentence?: Sentence, suggestion?: string, witness?: string[]): Analysis {
    return { rows, issue: { reason, sentence, suggestion, witness } };
  }
  function missing(fact: string, sentence?: Sentence) {
    const key = nextMissing(fact, rules, known);
    const suggestion = key === contradiction ? contradiction : formula(variable, key);
    if (key.startsWith('∈') && key.includes('∪') && empty) {
      const side = key.startsWith('∈B') ? '右' : '左';
      return stop(
        [
          '这里省略了从 A 进入并集的那一步。A 在' + side + '支。',
          'The argument leaves the union step implicit. A is on the ' + (side === '右' ? 'right' : 'left') + '.',
        ],
        sentence,
        suggestion,
      );
    }
    return stop(
      sentence
        ? ['这一步用到了还没写出的条件。', 'This step uses an unstated condition.']
        : ['这一方向还差一步。', 'This direction needs another step.'],
      sentence,
      suggestion,
    );
  }
  for (const sentence of parts) {
    const { fact, conflict } = sentence;
    if (!fact)
      return stop(
        [
          '这一句还无法识别。请保留原意，改写成一条成员关系或一句“矛盾”。',
          'This clause is unrecognized. Try a single membership claim or “contradiction”.',
        ],
        sentence,
      );
    if (finished) {
      if (empty || direction === 'reverse')
        return stop(
          ['证明目标已闭合，请单独核对后面这句。', 'The goal is closed. Review this additional clause separately.'],
          sentence,
        );
      direction = 'reverse';
      known.clear();
      ({ first, goal, rules } = plan(lesson, true));
      finished = false;
    } else if (sentence.reverse)
      return stop(
        ['还需要完成正向包含，再换方向。', 'Finish the forward inclusion before changing direction.'],
        sentence,
      );
    const number = rows.length + 1;
    if (!known.size) {
      variable = sentence.variable ?? 'x';
      const opening = formula(variable, first);
      if (fact !== first)
        return stop(
          [
            '请核对这一方向的起点。要从 ' + opening + ' 出发。',
            'Check the starting assumption. Begin with ' + opening + '.',
          ],
          sentence,
        );
      rows.push({
        sentence,
        direction,
        meaning: opening,
        from: [],
        reason: start,
        lean: '· intro ' + variable + ' h' + number,
      });
      known.set(first, number);
      continue;
    }
    if (sentence.variable && sentence.variable !== variable)
      return stop(
        [
          '这里更换了元素。当前讨论的是 ' + variable + '。',
          'This changes the element. The current element is ' + variable + '.',
        ],
        sentence,
      );
    if (conflict && !known.has(conflict))
      return stop(
        [
          '前文还没有你引用的条件 ' + formula(variable, conflict) + '。',
          'The cited fact ' + formula(variable, conflict) + ' has not been established.',
        ],
        sentence,
      );
    if (known.has(fact))
      return stop(
        ['这条条件已经出现。请检查是否在重复前提。', 'This clause repeats an earlier fact. Check the intended step.'],
        sentence,
      );
    const rule = citedRule(fact, rules, known);
    if (!rule) {
      const witness = counterexample([...known.keys()], fact)?.map(f => formula(variable, f));
      if (witness)
        return stop(
          [
            '下面的取值满足这一方向之前的所有条件，却推翻了这句。',
            'These memberships satisfy the earlier conditions in this direction and refute this clause.',
          ],
          sentence,
          undefined,
          witness,
        );
      return stop(
        [
          '现有规则无法对应这句。保留原稿，可另用自由证明核对。',
          'No matching rule for this clause. Keep your draft and check the step in the Lean editor.',
        ],
        sentence,
      );
    }
    if (
      conflict &&
      !rule.needs.includes(conflict) &&
      !rule.needs.some(key => rules.get(key)?.needs.includes(conflict) && conflict !== first)
    )
      return stop(['请指出互相矛盾的两条成员关系。', 'Identify the two opposing membership claims.'], sentence);
    if (rule.needs.some(key => !known.has(key))) return missing(fact, sentence);
    const from = rule.needs.map(key => known.get(key)!);
    const term = rule.term(...from.map(i => 'h' + i));
    const meaning = formula(variable, fact);
    const leanType = meaning.replaceAll('∖', '\\');
    finished = fact === goal;
    const lean = finished ? '  exact ' + term : '  have h' + number + ' : ' + leanType + ' := ' + term;
    rows.push({ sentence, direction, meaning, from, reason: rule.reason, lean });
    known.set(fact, number);
  }
  if (!known.size)
    return stop(['先写下任取的元素和它所属的集合。', 'Start with an element and the set it belongs to.']);
  if (!finished) return missing(goal);
  if (empty)
    rows.push({
      direction: 'reverse',
      from: [],
      meaning: '∅ ⊆ ' + sides(lesson).left,
      reason: ['反向包含由空集是任意集合的子集得到。', 'The empty set is a subset of every set.'],
      lean: '· exact Set.empty_subset _',
    });
  else if (direction === 'forward')
    return stop([
      '目前只证明了一个方向。请从右侧任取元素，证明反向包含。',
      'Only the forward inclusion is proved. Take an element of the right side for the reverse inclusion.',
    ]);
  return { rows, body: [inclusionStart, ...rows.map(row => row.lean)].join('\n') };
}
