import { describe, expect, it } from 'vitest';
import type { ResearchFeedback, ResearchStatementVersion } from '../apps/web/researchProjectTypes';
import {
  readingOutline,
  readingSymbols,
  quantifierSteps,
  notesFor,
  guideChapters,
} from '../apps/web/client/readingGuide';
import {
  heading,
  splitBody,
  publicContributions,
  guideKinds,
  discussionThreads,
  postHash,
  workHash,
  supportedWork,
  attemptBody,
  attemptParts,
  readerAttempts,
  questionAttempts,
} from '../apps/web/client/readerThreads';
import {
  guideAnswer,
  guideComplete,
  guideBody,
  guideParts,
  guidePassage,
  workedExample,
  firstCheck,
  guideEvidence,
  guideQuestion,
  discussionPrompt,
} from '../apps/web/client/guideDraft';

import { balances } from '../apps/web/client/p057Materials';

const version = { id: 'v1', source: 'lemma step : True := by sorry' } as ResearchStatementVersion;
const entry = (id: string, text: string, extra: Partial<ResearchFeedback> = {}): ResearchFeedback => ({
  id: 'feedback-' + id,
  projectId: 'project',
  requestId: id,
  author: { id: 'a', displayName: 'A' },
  createdAt: '2026-01-01',
  kind: 'discussion',
  visibility: 'public',
  statementVersionId: 'v1',
  text,
  ...extra,
});
describe('Reading a public version', () => {
  it('matches exact exercise quotes across languages and brings open checks above answered attempts', () => {
    const questions = ['从哪里入手 · A\nFind $d$.', 'Where to start · A\nFind $d$.'];
    const check = 'Does $d>0$ matter?';
    const post = (id: string, question: string, review?: string) =>
      entry(id, heading('discussion', 'comment', false) + '\n\n' + attemptBody(question, '$d=2$', false, review));
    const root = post('a', questions[0]!, check);
    const leaf = entry('b', 'Yes.', { sourceFeedbackId: root.id });
    const waiting = post('c', questions[1]!, check);
    const other = post('d', questions[1]!.replace('d', 'x'), check);
    const legacy = post('e', questions[0]!);
    const wrong = entry('f', heading('L1', 'comment', false) + '\n\n' + attemptBody(questions[0]!, 'line 1', true));
    const rows = publicContributions(
      [
        root,
        leaf,
        waiting,
        other,
        legacy,
        wrong,
        entry('g', root.text, { statementVersionId: 'v0' }),
        entry('h', root.text, { sourceFeedbackId: leaf.id }),
      ],
      version,
      [],
    ).rows;
    const attempts = readerAttempts(rows, 'discussion', 'v1');
    const matches = questionAttempts(attempts, questions);
    expect(matches.map(x => [x.row.entry.id, x.replies])).toEqual([
      [waiting.id, 0],
      [legacy.id, 0],
      [root.id, 2],
    ]);
    expect(matches[0]?.check).toBe(check);
    expect(questionAttempts(attempts, ['从哪里入手 · B\nFind $d$.'])).toEqual([]);
    expect(readerAttempts(rows, 'discussion', 'v2')).toEqual([]);
  });
  it('keeps a multiline calculation intact when a review question is present or ambiguous', () => {
    const answer = 'Compare the two differences.\n\n$$3-1=2$$';
    for (const en of [true, false]) {
      const body = attemptBody('Q', answer, en, 'Check $d$.');
      expect(attemptParts(body)).toEqual({ question: 'Q', answer, check: 'Check $d$.' });
      expect(attemptParts(body + '\nAnother step.')?.answer).toContain('Another step.');
      expect(attemptBody('Q', answer, en, '   ')).toBe(attemptBody('Q', answer, en));
    }
  });
  it('reads only explicitly separated questions and attempts, preserving all math and unstructured older posts', () => {
    const question = 'A · $a_{i+1}-a_i$?\n\nCompare both differences.';
    const answer = 'Step one.\n\n$$' + '1+'.repeat(80) + '2=82$$\n\nLast line.';
    for (const en of [true, false]) {
      const body = attemptBody(question, answer, en);
      const { rows } = publicContributions(
        [entry('test', heading('discussion', 'comment', en) + '\n\n' + body)],
        version,
        [],
      );
      expect(attemptParts(rows[0]!.body)).toEqual({ question, answer });
      expect(attemptParts(attemptBody(question, '', en))).toBeUndefined();
      expect(attemptParts(body + '\n\n' + body)).toBeUndefined();
    }
    expect(attemptParts('从哪里入手 · A\n' + question + '\n\n' + answer)).toBeUndefined();
  });
  it('follows replies beyond the recent page while separating adjacent tasks and unavailable parents', () => {
    const root = entry('root', heading('lean', 'result', true) + '\n\nCheck here');
    const child = entry('child', heading('lean', 'comment', false) + '\n\nOne step', { sourceFeedbackId: root.id });
    const leaf = entry('leaf', 'next', { sourceFeedbackId: child.id });
    const separate = entry('another', heading('L1', 'result', false) + '\n\nother line', { sourceFeedbackId: root.id });
    const rows = publicContributions(
      [
        root,
        child,
        separate,
        ...Array.from({ length: 8 }, (_, i) => entry(String(i), 'unrelated')),
        leaf,
        entry('earlier', 'unavailable', { statementVersionId: 'v0' }),
        entry('reply', 'skipped', { sourceFeedbackId: 'feedback-earlier' }),
      ],
      version,
      [],
    ).rows;
    const { byId, threads } = discussionThreads(rows);
    expect(threads.get(leaf.id)?.map(row => row.entry.id)).toEqual([root.id, child.id, leaf.id]);
    expect(threads.get(separate.id)).toHaveLength(1);
    expect(byId.has('feedback-reply')).toBe(false);
    expect(workHash.exec(postHash(byId.get(leaf.id)!))?.slice(1)).toEqual(['lean', leaf.id]);
    expect(workHash.test('#work-feedback-q/post/feedback-leaf')).toBe(true);
    expect(workHash.test('#work-L1/post/feedback-leaf/extra')).toBe(false);
    expect(supportedWork('L1/post/feedback-leaf', version)).toBe(false);
  });
  it('carries only the question into a discussion and keeps mathematical brackets intact', () => {
    const example = '**Try it**\nWhat is $[S]$?\n**Worked solution**\nA calculation\n**What it shows**\nAnswer. [L9]';
    expect(discussionPrompt('example', example)).toBe('What is $[S]$?');
    expect(discussionPrompt('firstStep', '试算 $x=1$。[S]\n\n[核对](#work-feedback-2)')).toBe('试算 $x=1$。');
    expect(discussionPrompt('example', 'Legacy prose. [T]')).toBe('Legacy prose.');
  });
  it('keeps the first check quotable across drafting, review and publication with an optional work link', () => {
    const choices = [{ key: 'feedback-check' as const, title: 'Check', summary: 'Check one input', available: true }];
    const evidence = { included: new Set([3]), choices };
    for (const [questionLabel, hintLabel, reportLabel] of [
      ['要核对的问题', '第一步提示', '反馈什么'],
      ['Question to check', 'First hint', 'What to report'],
    ]) {
      const question = 'Compare $[S]$ and $x=2$.';
      const source = [
        '**' + questionLabel + '**',
        question,
        '**' + hintLabel + '**',
        'Substitute 2.',
        '**' + reportLabel + '**',
        'Give the first failure. [L3] [W1]',
      ].join('\n');
      const response = guideAnswer({ answer: '@firstStep\n' + source }, ['firstStep'], evidence);
      const saved = guideParts(guideBody(response.accepted, true)).firstStep!;
      expect(saved).toContain('](#work-feedback-check)');
      expect(discussionPrompt('firstStep', saved)).toBe(question);
      const review = guideAnswer(
        { answer: '@firstStep\nClarify the inputs.\n@revision\n' + source },
        ['firstStep'],
        evidence,
        true,
      );
      expect(review.corrections.firstStep?.text).toBe(saved);
      const prose = guidePassage(source.replace('[W1]', '')).prose;
      expect(firstCheck(prose)).toEqual({ question, hint: 'Substitute 2.', report: 'Give the first failure.' });
      expect(firstCheck(prose + '\n**' + reportLabel + '**')).toBeUndefined();
    }
    expect(firstCheck('Earlier prose.')).toBeUndefined();
    expect(discussionPrompt('firstStep', 'Earlier prose. [S]')).toBe('Earlier prose.');
  });
  it('pairs a first check with the current obstacle and prefers edited conditions over published ones', () => {
    const source = [
      'def oldInput := 1',
      'def newInput := 2',
      ...Array(500).fill('-- unrelated'),
      'theorem target : True := by sorry',
    ].join('\n');
    const v = { ...version, source };
    const article = entry(
      'full',
      heading('discussion', 'guide', true) +
        '\n\n' +
        guideBody({ example: 'Example [S]', obstacle: 'Published condition [L1]' }, true),
    );
    const rows = publicContributions(
      [article, entry('other', heading('L1', 'obstacle', true) + '\n\nElsewhere')],
      v,
      [],
    ).rows;
    const context = { version: v, work: 'discussion' as const, subject: 'Topic', rows };
    const first = guideEvidence(context, ['firstStep']);
    expect(first.source).toContain('Published condition');
    expect(first.source).toContain('[L1] def oldInput');
    expect(first.source).not.toContain('Elsewhere');
    const edited = guideEvidence(context, ['firstStep'], guideBody({ obstacle: 'Edited condition [L2]' }, false));
    expect(edited.source).toContain('Edited condition');
    expect(edited.source).toContain('[L2] def newInput');
    expect(edited.source).not.toContain('Published condition');
    expect(edited.source).toContain('Example [S]');
  });
  it('checks all balances, including parallel edges, zero firings and several simultaneous debts', () => {
    const firings = Array<number>(38).fill(0);
    const initial = balances(firings);
    expect(initial.flatMap((n, i) => (n ? [[i, n]] : []))).toEqual([
      [0, 2],
      [5, 1],
      [6, 1],
      [9, 2],
    ]);
    firings[9] = 1;
    const single = balances(firings);
    expect([single[2], single[9], single[10], single[37]]).toEqual([1, -2, 1, 2]);
    firings[3] = 2;
    firings[10] = 1;
    const trial = balances(firings);
    expect(trial[10]).toBe(1);
    expect(trial.flatMap((n, i) => (n < 0 ? [[i, n]] : []))).toEqual([
      [3, -7],
      [9, -1],
    ]);
    expect(trial.reduce((sum, n) => sum + n, 0)).toBe(6);
    firings.fill(1);
    expect(balances(firings)).toEqual(initial);
    firings[37] = 0;
    expect(balances(firings)).toEqual(initial.map((n, i) => (i === 9 ? 0 : i === 37 ? 2 : n)));
  });
  it('reads definitions and separates targets, auxiliary lemmas and placeholders in comments', () => {
    const source = [
      'namespace Demo',
      '/- One more. -/',
      'def next (n : ℕ) := n + 1',
      'lemma aux : True := by admit',
      'lemma done : True := by trivial -- sorry',
      '/-- Goal -/',
      'theorem goal : ∀ n : ℕ, ∃ m : ℕ, n < m := by sorry',
      'end Demo',
    ].join('\n');
    const outline = readingOutline({
      ...version,
      source,
      targets: [{ theoremName: 'Demo.goal', proofPath: 'Main.lean' }],
    });
    expect(outline.map(item => [item.line, item.target, item.sorry])).toEqual([
      [3, false, false],
      [4, false, true],
      [5, false, false],
      [7, true, true],
    ]);
    expect(outline[0]?.doc).toBe('One more.');
    const goal = outline[3]!;
    expect(goal.doc).toBe('Goal');
    expect(quantifierSteps(goal.signature!, false).map(s => s.meaning)).toEqual(['任取', '找出', '验证']);
    expect(quantifierSteps('∀ x ∈ S, x = x', true)).toEqual([]);
    expect(readingSymbols('∀ n, n \\geq 0', true).map(s => s.symbol)).toEqual(['≥', '∀']);
  });
  it('explains parameters and hypotheses before the goal without changing quantifier order', () => {
    expect(quantifierSteps('(k l : ℕ) (h : k ≥ l) (hl : l ≥ 2) : ∀ x y : ℕ, ∃ z : ℕ, R k l x y z', true)).toEqual([
      { meaning: 'Given', choice: 'k l : ℕ' },
      { meaning: 'Assume', choice: 'h : k ≥ l' },
      { meaning: 'Assume', choice: 'hl : l ≥ 2' },
      { meaning: 'Take any', choice: 'x y : ℕ' },
      { meaning: 'Find', choice: 'z : ℕ' },
      { meaning: 'Show', choice: 'R k l x y z' },
    ]);
    expect(quantifierSteps('(f : (ℕ → ℕ)) : P f', true)).toEqual([]);
  });
  it('publishes a six-section guide as a single scoped note alongside author-written explanations', () => {
    const original = guideKinds.map(k => '@' + k + '\n' + k + ' $x \\geq 1$ [L1]').join('\n\n');
    const sections = guideParts(original);
    expect(Object.keys(sections)).toEqual(guideKinds);
    expect(guidePassage(original).lines).toEqual([1]);
    for (const en of [true, false]) {
      const body = guideBody(sections, en);
      expect(guideParts(body)).toEqual(sections);
      const rows = publicContributions(
        [
          entry('a', heading('L1', 'example', false) + '\n\nmy own example'),
          entry('b', heading('L1', 'guide', en) + '\n\n' + body),
          entry('c', heading('L1', 'guide', en) + '\n\n' + body, { statementVersionId: 'other' }),
        ],
        version,
        [],
      ).rows;
      const grouped = notesFor(rows, 'L1');
      expect(grouped.size).toBe(6);
      expect([...grouped.get('example')!.values()].map(x => x.body)).toEqual(['my own example', sections.example]);
      expect(notesFor(rows, 'discussion').size).toBe(0);
    }
    expect(guideQuestion(false, 'example')).toContain('@example');
    expect(guideQuestion(true, 'example')).not.toContain('@firstStep');
  });
  it('uses the main example for a single section, keeps its cited line and follows edits instead of stale data', () => {
    const source = [
      'def chosen := 7',
      'def changed := 9',
      ...Array(500).fill('-- unrelated'),
      'theorem target : True := by sorry',
    ].join('\n');
    const v = { ...version, source };
    const note = (id: string, body: string) => entry(id, heading('discussion', 'guide', true) + '\n\n' + body);
    const article = note('full', guideBody({ example: 'chosen input [L1]', approach: 'Generalize [S]' }, true));
    const manual = entry('other', heading('discussion', 'example', false) + '\n\nother input');
    const foreign = entry('wrong', heading('L1', 'example', false) + '\n\nwrong topic');
    const rows = publicContributions([manual, article, foreign], v, []).rows;
    const context = { version: v, work: 'discussion' as const, subject: 'Input', rows };
    const selected = guideChapters(rows, 'discussion', v).chapters.get('example')!;
    expect(selected.map(row => row.body)).toEqual(['chosen input [L1]', 'other input']);
    const input = guideEvidence(context, ['obstacle']);
    expect(input.source).toContain('chosen input');
    expect(input.source).toContain('[L1] def chosen');
    expect(input.source).not.toMatch(/other input|wrong topic/);
    const edit = guideEvidence(context, ['approach'], guideBody({ example: 'new input [L2]' }, false));
    expect(edit.source).toContain('new input');
    expect(edit.source).toContain('[L2] def changed');
    expect(edit.source).not.toMatch(/chosen input|other input/);
    const update = note('update', guideBody({ example: 'replacement [S]' }, false));
    const latest = publicContributions([article, update], v, []).rows;
    const amended = guideEvidence({ ...context, rows: latest }, ['firstStep']);
    expect(amended.source).toContain('replacement');
    expect(amended.source).not.toContain('chosen input');
    for (const override of [{ visibility: 'members' as const }, { statementVersionId: 'v0' }]) {
      const bad = rows.map(row => ({ ...row, entry: { ...row.entry, ...override } }));
      expect(guideEvidence({ ...context, rows: bad }, ['approach']).source).not.toMatch(/chosen input|other input/);
    }
  });
  it('keeps late proof targets and the selected line in the reading API budget and isolates public notes', () => {
    const v = {
      ...version,
      statement: 'actual question',
      source:
        '\n' +
        ('  -- ' + 'x'.repeat(125) + '\n').repeat(1050) +
        'lemma late : True := by sorry\n\ntheorem finalTarget : True := by sorry',
      targets: [{ theoremName: 'finalTarget', proofPath: 'Main.lean' }],
    };
    const rows = publicContributions(
      [
        entry('handoff', heading('L1052', 'handoff', true) + '\n\nunfinished check'),
        entry('elsewhere', heading('discussion', 'result', true) + '\n\nother task'),
      ],
      v,
      [],
    ).rows;
    const evidence = guideEvidence({ version: v, subject: 'which step?', work: 'L1052', rows });
    expect(evidence.source.length).toBeLessThanOrEqual(100000);
    expect(evidence.source).toContain('[L1052] lemma late');
    expect(evidence.source).toContain('[L1054] theorem finalTarget');
    expect(evidence.included.has(1053)).toBe(false);
    expect(evidence.source).toContain('unfinished check');
    expect(evidence.source).not.toContain('other task');
    expect(evidence.excerpt).toBe(true);
  });
  it('keeps notes on the right version, subproblem and author across languages', () => {
    const split = entry('q', heading('discussion', 'split', false) + '\n\n' + splitBody('Q', 'A', 'B', false, true));
    const body = heading('feedback-q', 'example', true) + '\n\n';
    const child = { sourceFeedbackId: split.id };
    const feedback = [
      split,
      entry('1', body + 'original', child),
      entry('2', body + 'update', child),
      entry('3', body + 'second', { ...child, author: { id: 'b', displayName: 'B' } }),
      entry('4', body + 'hidden', { ...child, visibility: 'members' }),
      entry('5', body + 'wrong version', { ...child, statementVersionId: 'v2' }),
      entry('6', heading('discussion', 'intuition', false) + '\n\nmain'),
    ];
    const { rows } = publicContributions(feedback, version, []);
    expect([...notesFor(rows, 'feedback-q').get('example')!.values()].map(r => r.body)).toEqual(['update', 'second']);
    expect(notesFor(rows, 'discussion').get('intuition')?.get('a')?.body).toBe('main');
    expect(notesFor(rows, 'discussion').has('example')).toBe(false);
    expect(rows.map(r => r.body)).toEqual(['original', 'update', 'second', 'main']);
  });
});

describe('Drafting a guide for the current reader', () => {
  const evidence = { included: new Set([1, 3]), choices: [] };
  it('keeps the selected line, its definitions and a remote target without the unrelated long proof', () => {
    const source = [
      'def base (x : ℕ) := x + 1',
      'def twice (x : ℕ) := base (base x)',
      'lemma extra : True := by',
      ...Array.from({ length: 500 }, () => '  skip -- unrelated tactics'),
      '  trivial',
      'theorem goal (n : ℕ) (h : n > 0) :',
      '    twice n ≥ 2 := by',
      '  sorry',
    ].join('\n');
    const context = {
      version: { ...version, source, statement: 'An inequality' },
      work: 'discussion' as const,
      subject: 'Bounds',
      rows: [],
    };
    const example = guideEvidence(context, ['example']);
    expect(example.source).toContain('[L1] def base');
    expect(example.source).toContain('[L2] def twice');
    expect(example.source).toContain('[L505] theorem goal');
    expect(example.source).not.toContain('unrelated tactics');
    expect(example.excerpt).toBe(true);
    expect(guideEvidence({ ...context, work: 'L380' }, ['obstacle']).included.has(380)).toBe(true);
    expect(guideEvidence(context, ['example'], 'A prior claim [L201]').included.has(201)).toBe(true);
  });
  it('retrieves a named lemma and its prerequisites for a focused section, including Chinese adjacent text', () => {
    const source = [
      'def baseValue (x : ℕ) := x + 1',
      'def twice (x : ℕ) := baseValue (baseValue x)',
      'lemma remote_bound (x : ℕ) :',
      '  twice x ≥ 2 := by',
      ...Array.from({ length: 500 }, () => '  skip -- unrelated proof'),
      '  sorry',
      'theorem goal : True := by trivial',
    ].join('\n');
    const context = { version: { ...version, source }, subject: 'Bounds', work: 'discussion' as const, rows: [] };
    expect(guideEvidence(context, ['example']).included.has(3)).toBe(false);
    const focus = '请用remote_bound解释这个例子';
    const input = guideEvidence(context, ['example'], '', focus);
    expect(input.source).toContain('[L1] def baseValue');
    expect(input.source).toContain('[L3] lemma remote_bound');
    expect(input.source).toContain('[L4]   twice');
    expect(input.included.has(250)).toBe(false);
    expect(input.source).toContain('[L505]   sorry');
    expect(input.included.has(506)).toBe(true);
    expect(guideQuestion(false, 'example', focus, false, input.selection)).toContain('remote_bound · L3');
    expect(guideAnswer({ answer: '@example\nA calculation [L4]' }, ['example'], input).missing).toEqual([]);
  });
  it('selects explicit ranges and rejects missing, blank and reversed lines without inferring them from parameters', () => {
    const source = [
      'lemma longProof : True := by',
      '',
      ...Array.from({ length: 800 }, () => '  skip -- ' + 'x'.repeat(140)),
      'theorem goal : True := by trivial',
    ].join('\n');
    const context = { version: { ...version, source }, subject: 'Line', work: 'discussion' as const, rows: [] };
    const input = guideEvidence(
      context,
      ['example'],
      '',
      'L32–L68、第 401 到 425 行 and line 640, x = 200, L2 L700-620 L90000',
    );
    expect(input.selection.unavailable).toEqual(['L2', 'L700-620', 'L90000']);
    for (const n of [32, 50, 68, 401, 412, 425, 640, 803]) expect(input.included.has(n)).toBe(true);
    for (const n of [2, 200, 620, 700, 90000]) expect(input.included.has(n)).toBe(false);
    const large = guideEvidence(context, ['example'], '', 'L10-800');
    expect(large.source.length).toBeLessThanOrEqual(100000);
    expect(large.incomplete).toHaveLength(1);
  });
  it('recognizes qualified and explicitly quoted names and avoids guessing short or shadowed names', () => {
    const source = [
      'namespace Alpha',
      'def same := 1',
      'end Alpha',
      'namespace Beta',
      'def same := 2',
      'end Beta',
      'def x := 3',
      '-- def hidden := 4',
      'theorem goal : True := by trivial',
    ].join('\n');
    const context = { version: { ...version, source }, subject: 'Names', work: 'discussion' as const, rows: [] };
    const ambiguous = guideEvidence(context, ['notation'], '', 'same x hidden and `missing`');
    expect(ambiguous.selection.matches).toHaveLength(0);
    expect(ambiguous.selection.ambiguous).toEqual(['same']);
    expect(ambiguous.selection.unavailable).toEqual(['missing']);
    const named = guideEvidence(context, ['notation'], '', 'Beta.same and `x`');
    expect(named.selection.matches.map(m => m.first)).toEqual([5, 7]);
  });
  it('saves complete sections around a bad line, a duplicate and a truncated tail, then requests only the gaps', () => {
    const result = guideAnswer(
      {
        answer: [
          '## @intuition',
          'Question [S]',
          '@notation',
          'Symbol [L1]',
          '@example: Calculation [L2]',
          '@approach',
          'Proposed implication [T]',
          '@approach',
          'Another proposal [S]',
          '@obstacle',
          'Gap [L3]',
          '@firstStep',
          'Unfinished [L1]',
        ].join('\n'),
        truncated: true,
      },
      guideKinds,
      evidence,
    );
    expect(result.accepted).toEqual({ intuition: 'Question [S]', notation: 'Symbol [L1]', obstacle: 'Gap [L3]' });
    expect(result.invalid).toEqual(['[L2]']);
    expect(result.missing).toEqual(['example', 'approach', 'firstStep']);
    const question = guideQuestion(false, result.missing, '核对前提');
    expect(question).toContain('核对前提');
    expect(question).toContain('@example');
    expect(question).not.toContain('@notation');
    const repair = guideAnswer(
      { answer: '@notation\nOverwrite [L1]\n@example\nNew [S]\n@approach\nStep [T]\n@firstStep\nTry [L3]' },
      result.missing,
      evidence,
    );
    expect(repair.accepted.notation).toBeUndefined();
    expect(guideComplete({ text: guideBody(result.accepted, false) })).toBe(false);
    expect(guideComplete({ text: guideBody({ ...result.accepted, ...repair.accepted }, false) })).toBe(true);
  });
  it('preserves the exercise, calculation and scope through review, editing and publication in either language', () => {
    for (const [en, labels] of [
      [false, ['先试一试', '计算过程', '这说明什么']],
      [true, ['Try it', 'Worked solution', 'What it shows']],
    ] as const) {
      const [question, calculation, conclusion] = labels;
      const content = [
        '**' + question + '**',
        '$x=2$. $x^2=?$',
        '**' + calculation + '**',
        '$2^2=2\\cdot2$.',
        '',
        '$2\\cdot2=4$.',
        '**' + conclusion + '**',
        'One instance. [L1]',
      ].join('\n');
      const result = guideAnswer({ answer: '@example\n' + content }, ['example'], evidence);
      const saved = guideBody(result.accepted, en);
      const passage = guidePassage(guideParts(saved).example!);
      expect(passage.lines).toEqual([1]);
      expect(workedExample(passage.prose)).toEqual({
        question: '$x=2$. $x^2=?$',
        calculation: '$2^2=2\\cdot2$.\n\n$2\\cdot2=4$.',
        conclusion: 'One instance.',
      });
      const review = guideAnswer(
        { answer: '@example\nCheck inputs.\n@revision\n' + content },
        ['example'],
        evidence,
        true,
      );
      expect(review.corrections.example?.text).toBe(content);
      expect(workedExample(passage.prose.replace('**' + calculation + '**', ''))).toBeUndefined();
      expect(workedExample(passage.prose + '\n**' + question + '**')).toBeUndefined();
    }
    expect(workedExample('A legacy example.\n\n$2^2=4$.')).toBeUndefined();
  });
  it('moves citations out of the prose without altering math, code or the source draft', () => {
    const paragraph = '先看 $[S]$ 和 `[L8]`。[T]\n\n得到 $x=2$。 [S] [L3] [L3]';
    expect(guidePassage(paragraph)).toMatchObject({
      prose: '先看 $[S]$ 和 `[L8]`。\n\n得到 $x=2$。',
      statement: true,
      topic: true,
      lines: [3],
    });
    expect(guideAnswer({ answer: '@example\n' + paragraph }, ['example'], evidence).accepted.example).toBe(paragraph);
    expect(guideAnswer({ answer: '@example\nThe class $[S]$.' }, ['example'], evidence).missing).toEqual(['example']);
  });
  it('publishes a deliberate single section but keeps accidental partial drafts private', () => {
    const text = guideBody({ example: '$2+1=3$ [L1]' }, true);
    expect(guideComplete({ text, only: 'example' })).toBe(true);
    expect(guideComplete({ text, only: 'notation' })).toBe(false);
    expect(guideComplete({ text })).toBe(false);
    expect(guideAnswer({ answer: '@example\nMissing evidence' }, ['example'], evidence).missing).toEqual(['example']);
    const { rows } = publicContributions(
      [entry('single', heading('discussion', 'guide', true) + '\n\n' + text)],
      version,
      [],
    );
    expect([...notesFor(rows, 'discussion').keys()]).toEqual(['example']);
  });
  it('keeps a second reading separate from the draft and checks the proposed replacement against the same evidence', () => {
    const review = guideAnswer(
      {
        answer:
          '@intuition\nOK\n@example\nThe sum is off by one.\n@revision\n$2+1=3$ [L1]\n@obstacle\nUnsupported.\n@revision\nGap [L999]',
      },
      ['intuition', 'example', 'obstacle'],
      evidence,
      true,
    );
    expect(review.accepted).toEqual({});
    expect(review.corrections).toEqual({ example: { reason: 'The sum is off by one.', text: '$2+1=3$ [L1]' } });
    expect(review.missing).toEqual(['obstacle']);
    expect(review.invalid).toEqual(['[L999]']);
    expect(guideAnswer({ answer: '@example\nOK', truncated: true }, ['example'], evidence, true).missing).toEqual([
      'example',
    ]);
  });
  it('resolves only supplied, open work to a stable link before the display order can change', () => {
    const context = {
      version,
      subject: 'Question',
      work: 'discussion' as const,
      rows: [],
      tasks: [
        { key: 'feedback-busy' as const, title: 'Taken', summary: 'busy', available: false },
        { key: 'feedback-avail' as const, title: 'Small case', summary: 'check x', available: true },
      ],
    };
    const input = guideEvidence(context, ['firstStep']);
    expect(input.source).toContain('[W1] Proposed task: Small case');
    expect(input.source).not.toContain('Taken');
    expect(guideEvidence(context, ['notation']).choices).toHaveLength(0);
    const draft = guideAnswer({ answer: '@firstStep\nTry this. [W1]' }, ['firstStep'], input);
    context.tasks[0]!.available = true;
    expect(draft.accepted.firstStep).toBe('Try this.\n\n[Small case](#work-feedback-avail)');
    expect(guideAnswer({ answer: '@firstStep\nTry another. [W2]' }, ['firstStep'], input).missing).toEqual([
      'firstStep',
    ]);
  });
});
