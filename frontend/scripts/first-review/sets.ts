type Prompt = [string, string];
export type Move = {
  alternatives?: string[];
  follow?: Record<string, Move>;
  finishes?: string[];
  before: string[];
  goal: string;
  ask: Prompt;
  hint: Prompt;
  line: string;
  wrong: string;
  feedback: Prompt;
};
export type Lesson = { name: string; claim: string; moves: Move[]; inclusions: Move[] };
export const inclusionStart = 'apply Set.Subset.antisymm';

function element(claim: string): Move {
  return {
    before: [],
    goal: claim,
    ask: [
      '你想逐个元素比较，还是分别证明两边互相包含？',
      'Would you compare membership for each element or prove both inclusions?',
    ],
    hint: [
      '集合外延性把等式变成左右两边的成员关系等价。',
      'Set extensionality asks whether x belongs to the left side exactly when it belongs to the right.',
    ],
    line: 'ext x',
    alternatives: ['apply Set.ext; intro x', inclusionStart],
    finishes: ['grind', 'ext x; grind'],
    wrong: 'rfl',
    feedback: [
      'rfl 要求两边按定义化简后相同。这里要证明两种成员条件等价，先用 ext 引入一个元素。',
      'rfl needs both sides to agree by definition. Here membership has two different descriptions. Use ext to compare them for one element.',
    ],
  };
}
// Applying the negation first turns False into an explicit disjunction.
// Lean accepts both branch tactics. The less direct branch changes the target to B.
function unionGoal(swapped: boolean): Move {
  const direct = swapped ? 'right' : 'left';
  const other = swapped ? 'left' : 'right';
  const inject = swapped ? 'inr' : 'inl';
  const wrong = swapped ? 'inl' : 'inr';
  const contradiction = `hn (Or.${inject} ha)`;
  const available: Move = {
    before: [],
    goal: 'x ∈ A',
    ask: ['哪条假设正好证明当前目标？', 'Which hypothesis already proves the current goal?'],
    hint: ['ha 的类型是 x ∈ A。', 'The type of ha is x ∈ A.'],
    line: 'exact ha',
    alternatives: ['assumption'],
    wrong: 'exact hn',
    feedback: [
      'hn 排除了并集中的成员关系。当前只需要 A 中的成员关系。',
      'hn rules out membership in the union. The current goal asks for membership in A.',
    ],
  };
  const indirect: Move = {
    before: [],
    goal: 'x ∈ B',
    ask: [
      'Lean 接受了这个分支。你手里的证明与新目标相符吗？',
      'Lean accepted the branch. Does the evidence you have match the new goal?',
    ],
    hint: [
      '先用 ha 构造并集的成员证明，再用 hn 得到 False。',
      'Use ha to prove membership in the union, then apply hn to get False.',
    ],
    line: `exact False.elim (${contradiction})`,
    wrong: 'exact ha',
    feedback: [
      'ha 证明 x ∈ A，当前要求 x ∈ B。可以用上一步换分支。',
      'ha proves x ∈ A. The current goal asks for x ∈ B. Step back to change branches.',
    ],
  };
  return {
    before: [],
    goal: swapped ? 'x ∈ B ∨ x ∈ A' : 'x ∈ A ∨ x ∈ B',
    ask: [
      '现在需要证明一个析取。你能直接证明哪一支？',
      'The goal is a disjunction. Which branch can you prove directly?',
    ],
    hint: ['left 选择左支，right 选择右支。', 'left selects the first branch and right the second.'],
    line: `exact Or.${inject} ha`,
    alternatives: [`exact .${inject} ha`],
    wrong: `exact Or.${wrong} ha`,
    feedback: ['这个构造子需要 x ∈ B，但 ha 证明的是 x ∈ A。', 'This constructor needs x ∈ B, while ha proves x ∈ A.'],
    follow: { [direct]: available, [other]: indirect },
  };
}
function empty(swapped: boolean): Lesson {
  const union = swapped ? 'B ∪ A' : 'A ∪ B';
  const description = swapped ? 'x ∈ B ∨ x ∈ A' : 'x ∈ A ∨ x ∈ B';
  const claim = `A \\ (${union}) = ∅`;
  const premise = `x ∈ A ∧ ¬ (${description})`;
  return {
    inclusions: [
      {
        before: ['  · intro x hx'],
        goal: 'x ∈ (∅ : Set α)',
        ask: ['hx.1 证明 x ∈ A。怎样用 hx.2 导出矛盾？', 'hx.1 proves x ∈ A. How can hx.2 yield a contradiction?'],
        hint: [`hx.2 排除了 x ∈ ${union}。`, `hx.2 rules out x ∈ ${union}.`],
        line: swapped ? 'exact hx.2 (Or.inr hx.1)' : 'exact hx.2 (Or.inl hx.1)',
        alternatives: [swapped ? 'exact hx.2 (.inr hx.1)' : 'exact hx.2 (.inl hx.1)'],
        wrong: swapped ? 'exact hx.2 (Or.inl hx.1)' : 'exact hx.2 (Or.inr hx.1)',
        feedback: [
          'hx.1 给出了 A 的成员证明。这一支需要 B 的成员证明。',
          'hx.1 proves membership in A. This branch needs membership in B.',
        ],
      },
      {
        before: ['  ·'],
        goal: `∅ ⊆ A \\ (${union})`,
        ask: [
          '反向包含的左侧是空集。哪条引理可以直接使用？',
          'The reverse inclusion starts with the empty set. Which lemma closes it?',
        ],
        hint: ['空集是任意集合的子集。', 'The empty set is a subset of every set.'],
        line: 'exact Set.empty_subset _',
        alternatives: ['intro x h; cases h'],
        wrong: 'exact Set.Subset.refl _',
        feedback: [
          '子集的自反性要求两侧按定义相同，当前目标的左侧是空集。',
          'Reflexivity requires definitionally equal sets. The set on the left is empty.',
        ],
      },
    ],
    name: swapped ? 'empty_right' : 'empty_left',
    claim,
    moves: [
      element(claim),
      {
        before: [`  change (${premise}) ↔ False`, '  constructor', '  · rintro ⟨ha, hn⟩'],
        goal: 'False',
        ask: [
          `ha 证明 x ∈ A，hn 排除了 x ∈ ${union}。怎样推出矛盾？`,
          `ha proves x ∈ A. The hypothesis hn rules out x ∈ ${union}. How can you get a contradiction?`,
        ],
        hint: [
          'x ∈ U ∪ V 表示 x ∈ U 或 x ∈ V。Or.inl 选左支，Or.inr 选右支。',
          'Membership in U ∪ V means membership in U or in V. Or.inl takes the left branch and Or.inr the right.',
        ],
        line: swapped ? 'exact hn (Or.inr ha)' : 'exact hn (Or.inl ha)',
        alternatives: [swapped ? 'exact hn (.inr ha)' : 'exact hn (.inl ha)'],
        follow: { 'apply hn': unionGoal(swapped) },
        wrong: swapped ? 'exact hn (Or.inl ha)' : 'exact hn (Or.inr ha)',
        feedback: [
          `这支需要 x ∈ B，ha 给的是 x ∈ A。看清 ${union} 里的 A 在哪一侧。`,
          `That branch needs x ∈ B. You have ha proving x ∈ A. Locate A in ${union}.`,
        ],
      },
      {
        before: ['  · intro h'],
        goal: premise,
        ask: [
          '反向推理只给出了 h 证明 False。怎样从矛盾推出当前目标？',
          'In the reverse direction h proves False. How can a contradiction close this goal?',
        ],
        hint: [
          'x 属于空集按定义就是 False。False.elim 可从矛盾推出任意命题。',
          'Membership in the empty set means False. False.elim derives any proposition from a contradiction.',
        ],
        line: 'exact False.elim h',
        alternatives: ['exact h.elim', 'cases h', 'contradiction'],
        wrong: 'exact h',
        feedback: [
          'h 的类型是 False，目标是两个条件的合取。需要先用矛盾消去。',
          'h has type False. The goal is a conjunction. Use elimination on the contradiction.',
        ],
      },
    ],
  };
}
function nested(last: boolean): Lesson {
  const claim = last ? '(A ∪ C) \\ (B ∪ C) = (A \\ B) \\ C' : '(A ∪ B) \\ (A ∪ C) = (B \\ A) \\ C';
  const union = last ? 'x ∈ A ∨ x ∈ C' : 'x ∈ A ∨ x ∈ B';
  const kept = last ? 'A' : 'B';
  const excluded = last ? 'B' : 'A';
  const noUnion = `¬ (x ∈ ${excluded} ∨ x ∈ C)`;
  const target = `(x ∈ ${kept} ∧ x ∉ ${excluded}) ∧ x ∉ C`;
  const forward = `(${union}) ∧ ${noUnion}`;
  const moves: Move[] = [
    element(claim),
    {
      before: [`  change (${forward}) ↔ (${target})`, '  constructor', '  · rintro ⟨hu, hn⟩'],
      goal: target,
      ask: [
        `先用 hn 证明 x ∉ ${excluded}。假定 h 证明 x ∈ ${excluded}，怎样导出矛盾？`,
        `Use hn to prove x ∉ ${excluded}. Suppose h proves x ∈ ${excluded}. Which injection contradicts hn?`,
      ],
      hint: [
        `被 hn 排除的是 ${excluded} ∪ C。看清 h 对应哪一支。`,
        `The union excluded by hn is ${excluded} ∪ C. Locate the branch supplied by h.`,
      ],
      line: `have ne : x ∉ ${excluded} := fun h => hn (Or.inl h)`,
      alternatives: [`have ne : x ∉ ${excluded} := fun h => hn (.inl h)`],
      wrong: `have ne : x ∉ ${excluded} := fun h => hn (Or.inr h)`,
      feedback: [
        `右支需要 x ∈ C，手里只有 x ∈ ${excluded}。`,
        `The right branch needs x ∈ C, but h proves x ∈ ${excluded}.`,
      ],
    },
    {
      before: ['    have nc : x ∉ C := fun h => hn (Or.inr h)'],
      goal: target,
      ask: [
        `已知 hu 证明 ${union}。排除哪一支就能得到 x ∈ ${kept}？`,
        `Given hu proving ${union}, which branch do you eliminate to keep x ∈ ${kept}?`,
      ],
      hint: [
        'resolve_left 用左支的否定排除左支，resolve_right 同理。',
        'resolve_left requires a refutation of the left branch. resolve_right rules out the right branch.',
      ],
      line: last ? 'have hk : x ∈ A := hu.resolve_right nc' : 'have hk : x ∈ B := hu.resolve_left ne',
      alternatives: [last ? 'have hk : x ∈ A := Or.resolve_right hu nc' : 'have hk : x ∈ B := Or.resolve_left hu ne'],
      wrong: last ? 'have hk : x ∈ A := hu.resolve_left nc' : 'have hk : x ∈ B := hu.resolve_right ne',
      feedback: last
        ? ['nc 排除的是 C。它在 hu 的右侧。', 'nc rules out C, which is on the right of hu.']
        : ['ne 排除的是 A。它在 hu 的左侧。', 'ne rules out A, which is on the left of hu.'],
    },
    {
      before: [],
      goal: target,
      ask: ['怎样将三个事实组合成两次求差的成员证明？', 'How do you group the three facts for a nested difference?'],
      hint: [
        '先由 hk 与 ne 得到内层差集的成员证明，再用 nc 排除 C。',
        'Group hk and ne for the inner difference, then exclude C using nc.',
      ],
      line: 'exact ⟨⟨hk, ne⟩, nc⟩',
      alternatives: ['exact And.intro (And.intro hk ne) nc'],
      wrong: 'exact ⟨hk, ⟨ne, nc⟩⟩',
      feedback: [
        '第一项本身就是一个差集的成员证明，它需要一对证据。',
        'The first component proves membership in a difference. It needs two pieces of evidence.',
      ],
    },
    {
      before: ['  · rintro ⟨⟨hk, ne⟩, nc⟩'],
      goal: forward,
      ask: [
        `反过来，hk 证明 x ∈ ${kept}。怎样先构造并集的成员证明，留下否定目标？`,
        `In reverse, hk proves x ∈ ${kept}. Build the union membership and leave the negation as a goal.`,
      ],
      hint: [
        'refine 中的 ?_ 留下一个子目标。检查 hk 对应原并集的哪一支。',
        'In refine, ?_ leaves a goal. Check which branch of the original union hk supplies.',
      ],
      line: last ? 'refine ⟨Or.inl hk, ?_⟩' : 'refine ⟨Or.inr hk, ?_⟩',
      alternatives: [last ? 'refine ⟨.inl hk, ?_⟩' : 'refine ⟨.inr hk, ?_⟩'],
      wrong: last ? 'refine ⟨Or.inr hk, ?_⟩' : 'refine ⟨Or.inl hk, ?_⟩',
      feedback: [
        `这条分支与 hk 的类型不同。请在 ${union} 中找到 x ∈ ${kept}。`,
        `That branch has the wrong type. Locate x ∈ ${kept} in ${union}.`,
      ],
    },
    {
      before: [],
      goal: noUnion,
      ask: [
        '假设 x 落在要排除的并集中。两种情形分别与哪条假设矛盾？',
        'Suppose x lies in the excluded union. Which fact rules out each branch?',
      ],
      hint: [
        `h.elim 按顺序处理 x ∈ ${excluded} 与 x ∈ C。`,
        `h.elim takes the cases x ∈ ${excluded} and x ∈ C in that order.`,
      ],
      line: 'exact fun h => h.elim ne nc',
      alternatives: ['exact fun h => Or.elim h ne nc', 'intro h; exact h.elim ne nc'],
      wrong: 'exact fun h => h.elim nc ne',
      feedback: [
        `第一支要排除 ${excluded}，nc 只能排除 C。`,
        `The first branch needs to rule out ${excluded}. The fact nc only rules out C.`,
      ],
    },
  ];
  // After unpacking the inclusion hypotheses, the remaining goals match the ext proof.
  const inclusions = moves.slice(1);
  inclusions[0] = {
    ...moves[1]!,
    before: ['  · intro x hx', `    change ${forward} at hx`, '    obtain ⟨hu, hn⟩ := hx', `    change ${target}`],
  };
  inclusions[3] = {
    ...moves[4]!,
    before: [
      '  · intro x hx',
      `    change ${target} at hx`,
      '    obtain ⟨⟨hk, ne⟩, nc⟩ := hx',
      `    change ${forward}`,
    ],
  };
  return {
    name: last ? 'exclude_shared_right' : 'exclude_shared_left',
    claim,
    moves,
    inclusions,
  };
}
export const lessons = [empty(false), empty(true), nested(false), nested(true)];
export const prelude = 'import Mathlib.Data.Set.Basic\n\nnamespace SetSteps\nvariable {α : Type*} (A B C : Set α)';
export function acceptedLines(move: Move) {
  return [move.line, ...(move.alternatives ?? []), ...Object.keys(move.follow ?? {}), ...(move.finishes ?? [])];
}

export function rejectedLines(move: Move) {
  return move.finishes ? [move.wrong, 'simp'] : [move.wrong];
}

export function checkLine(move: Move, input: string) {
  const line = input.trim().replace(/[ \t]+/gu, ' ');
  if (acceptedLines(move).includes(line)) return { kind: 'advance', line } as const;
  if (rejectedLines(move).includes(line)) return { kind: 'reject', line } as const;
  return { kind: 'unverified', line: input } as const;
}

// Replaying the learner's exact path also reconstructs the context after Undo.
export function proofAt(lesson: Lesson, answers: readonly string[], check = false) {
  const lines = [`theorem ${lesson.name} : ${lesson.claim} := by`];
  const route = answers[0] === inclusionStart ? [lesson.moves[0]!, ...lesson.inclusions] : lesson.moves;
  let stage = 0;
  let move: Move | undefined = route[stage];
  for (const answer of answers) {
    if (!move || !acceptedLines(move).includes(answer)) throw Error('Invalid set proof path');
    const indent = stage === 0 ? '  ' : '    ';
    lines.push(...move.before);
    if (check) {
      lines.push(indent + 'guard_target = (' + move.goal + ')');
      for (const rejected of rejectedLines(move)) lines.push(indent + 'fail_if_success ' + rejected);
    }
    lines.push(indent + answer);
    if (move.finishes?.includes(answer)) {
      stage = route.length;
      move = undefined;
    } else if (move.follow && Object.hasOwn(move.follow, answer)) {
      move = move.follow[answer];
    } else {
      stage++;
      move = route[stage];
    }
  }
  if (move) lines.push(...move.before);
  return { text: lines.join('\n'), move, stage, indent: stage === 0 ? '  ' : '    ' };
}

export function mySource(lesson: Lesson, answers: readonly string[], draft = '') {
  const state = proofAt(lesson, answers);
  const extra = state.move ? '\n' + state.indent + (draft.trim() || 'skip') : '';
  return [prelude, state.text + extra, 'end SetSteps\n'].join('\n\n');
}

export function setSource(check = false) {
  const proofs = lessons.map(
    l =>
      proofAt(
        l,
        l.moves.map(move => move.line),
        check,
      ).text,
  );
  return [prelude, ...proofs, 'end SetSteps\n'].join('\n\n');
}
