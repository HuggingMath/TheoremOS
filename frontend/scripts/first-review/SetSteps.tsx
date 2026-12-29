import { useState } from 'preact/hooks';
import { save, showPage, type Translate } from './frame';
import { FreeProof, type Draft } from './FreeProof';
import { ProofMeaning, type Manuscript } from './ProofMeaning';
import { fromGuided, initialLesson } from './proofDraft';
import { inclusionStart, lessons, proofAt, mySource, setSource, checkLine, type Lesson, type Move } from './sets';

type Event = { kind: 'typed' | 'picked' | 'hint' | 'choices' | 'undo' | 'reject' | 'unverified'; line?: string };
type Exercise = {
  answers: string[];
  entry: string;
  feedback?: 'reject' | 'unverified';
  hint: boolean;
  choices: boolean;
  events: Event[];
};

// Paired identities give the learner a chance to try the same idea with the union reversed.
function initial(index: number): Exercise {
  return { answers: [], entry: '', hint: false, choices: index % 2 === 0, events: [] };
}

function Trail({ events, t }: { events: Event[]; t: Translate }) {
  if (!events.length) return null;
  const label = {
    typed: t('手写通过', 'Written'),
    picked: t('选取通过', 'Selected'),
    hint: t('看提示', 'Hint opened'),
    choices: t('看选项', 'Choices opened'),
    undo: t('撤销', 'Undone'),
    reject: t('需要修改', 'Revise'),
    unverified: t('其他写法，待 Lean 核验', 'Other input, pending Lean'),
  };
  return (
    <details class="trail">
      <summary>{t('回看这次尝试', 'Review this attempt')}</summary>
      <ol>
        {events.map((event, i) => (
          <li key={i}>
            <span>{label[event.kind]}</span>
            {event.line && <code>{event.line}</code>}
          </li>
        ))}
      </ol>
    </details>
  );
}

function Feedback({ exercise, move, t }: { exercise: Exercise; move: Move; t: Translate }) {
  if (!exercise.feedback) return null;
  if (exercise.feedback === 'unverified')
    return (
      <p role="status" class="notice">
        {t(
          '分步练习暂时认不出这一行。转到自由证明，可以带上这一步请 Lean 核验。',
          'This line is outside the guided paths. Continue with your draft to check it in Lean.',
        )}
      </p>
    );
  return (
    <p role="status" class="notice">
      {exercise.entry.trim() === 'simp'
        ? t(
            '本题的初始目标上，simp 没有取得进展。试着先引入一个任意元素。',
            'On this initial goal, simp made no progress. Try introducing an arbitrary element first.',
          )
        : t(...move.feedback)}
    </p>
  );
}

function Options({
  exercise,
  move,
  lesson,
  t,
  tryLine,
  change,
}: {
  exercise: Exercise;
  move: Move;
  lesson: Lesson;
  t: Translate;
  tryLine: (line: string, origin: 'typed' | 'picked') => void;
  change: (patch: Partial<Exercise>, event?: Event) => void;
}) {
  const { choices, hint } = exercise;
  const index = exercise.answers.length;
  const lines = [move.line, move.wrong, ...Object.keys(move.follow ?? {})];
  if (index % 2 === 0) lines.reverse();
  if (index === 0) lines.push(inclusionStart);
  return (
    <>
      <div class="row lesson-tools">
        <button
          class="plain"
          aria-expanded={hint}
          onClick={() => change({ hint: !hint }, hint ? undefined : { kind: 'hint' })}
        >
          {hint ? t('收起提示', 'Hide hint') : t('给我一点提示', 'Give me a hint')}
        </button>
        <button
          class="plain"
          aria-expanded={choices}
          onClick={() => change({ choices: !choices }, choices ? undefined : { kind: 'choices' })}
        >
          {choices ? t('隐藏选项', 'Hide choices') : t('显示选项', 'Show choices')}
        </button>
      </div>
      {hint && <p class="guide">{t(...move.hint)}</p>}
      {choices && (
        <div class="choices">
          {lines.map(line => (
            <button key={line} onClick={() => tryLine(line, 'picked')}>
              {line}
            </button>
          ))}
        </div>
      )}
      {move === lesson.moves[0] && (
        <details>
          <summary>{t('可尝试的其他写法', 'Other ways to begin')}</summary>
          <p>
            {t(
              '也可以写 apply Set.ext; intro x。直接写 grind 会由 Lean 自动证明本题。',
              'You can also write apply Set.ext; intro x. The tactic grind automates the entire proof.',
            )}
          </p>
        </details>
      )}
    </>
  );
}

function SetTutor({ t }: { t: Translate }) {
  const local = !!document.querySelector('meta[name="theoremos-local-lean"]');
  const [start] = useState(() => initialLesson(location.search, local));
  const [selected, choose] = useState(start.index);
  const [mode, setMode] = useState<'guided' | 'free' | 'meaning'>(() =>
    new URLSearchParams(location.search).get('mode') === 'meaning' ? 'meaning' : start.free ? 'free' : 'guided',
  );
  const free = mode === 'free';
  const meaning = mode === 'meaning';
  const [manuscripts, setManuscripts] = useState<Record<string, Manuscript>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [work, setWork] = useState(() => lessons.map((_, i) => initial(i)));
  const lesson = lessons[selected]!;
  const exercise = work[selected]!;
  const { answers, entry } = exercise;
  const draft = drafts[lesson.name];
  const guided = fromGuided(lesson, answers, entry);
  function update(draft: Draft) {
    setDrafts(previous => ({ ...previous, [lesson.name]: draft }));
  }
  function lessonLabel(i: number) {
    if (meaning) {
      const page = manuscripts[lessons[i]!.name];
      if (page?.result?.kind === 'complete') return t('已核验', 'Checked');
      return page?.text ? t('草稿', 'Draft') : '';
    }
    if (free) {
      const saved = drafts[lessons[i]!.name];
      if (saved?.result?.kind === 'complete') return t('已核验', 'Checked');
      return saved?.body ? t('草稿', 'Draft') : '';
    }
    if (!states[i]!.move) return t('完成', 'Done');
    if (work[i]!.answers.length) return t('继续', 'Resume');
    return i % 2 === 0 ? t('引导', 'Guided') : t('自己写', 'Try it');
  }
  const states = lessons.map((l, i) => proofAt(l, work[i]!.answers));
  const { move, text, indent } = states[selected]!;
  const next = states.findIndex((s, i) => i !== selected && s.move);
  const automated = lesson.moves[0]!.finishes?.includes(answers[0] ?? '');
  function change(patch: Partial<Exercise>, event?: Event) {
    const updated = { ...exercise, ...patch };
    if (event) updated.events = [...exercise.events, event];
    setWork(work.map((w, i) => (i === selected ? updated : w)));
  }
  function advance(to: string[], event: Event) {
    change({ answers: to, entry: '', feedback: undefined, hint: false }, event);
  }
  function tryLine(input: string, origin: 'typed' | 'picked') {
    if (!move || !input.trim()) return;
    const result = checkLine(move, input);
    if (result.kind === 'advance') advance([...answers, result.line], { kind: origin, line: result.line });
    else
      change(
        { entry: input, feedback: result.kind },
        { kind: result.kind, line: result.kind === 'reject' ? result.line : undefined },
      );
  }
  return (
    <>
      <div class="intro">
        <h1>{t('用 Lean 证明四条集合等式', 'Prove four set identities in Lean')}</h1>
        <p>
          {meaning
            ? t(
                '用中英文短句或 LaTeX 写成员关系。逐句核对译法，再让 Lean 检查形式证明。',
                'Write membership claims in short English or Chinese sentences or LaTeX. Review the translation before checking the formal proof in Lean.',
              )
            : free
              ? t(
                  '任选一道题，写自己的证明。切换题目时会保留草稿。',
                  'Choose an identity and write your own proof. Each exercise keeps its draft in this tab.',
                )
              : t(
                  '第一、三题提供选项。第二、四题先自己写，卡住时可以看提示或打开选项。',
                  'Try the first and third identities with choices. Write your own lines for the second and fourth. Hints and choices are available whenever you need them.',
                )}
        </p>
      </div>
      <div class="tabs proof-mode">
        <button aria-pressed={mode === 'guided'} onClick={() => setMode('guided')}>
          {t('分步练习', 'Guided practice')}
        </button>
        <button aria-pressed={free} onClick={() => setMode('free')}>
          {t('自由证明', 'Write my own proof')}
        </button>
        <button aria-pressed={meaning} onClick={() => setMode('meaning')}>
          {t('用文字写证明', 'Write in words')}
        </button>
      </div>
      <div class="identities">
        {lessons.map((l, i) => (
          <button key={l.name} aria-pressed={selected === i} onClick={() => choose(i)}>
            <span>{l.claim}</span>
            <small>{lessonLabel(i)}</small>
          </button>
        ))}
      </div>
      {meaning ? (
        <ProofMeaning
          key={lesson.name}
          {...{ lesson, t, local }}
          draft={manuscripts[lesson.name]}
          update={page => setManuscripts(prev => ({ ...prev, [lesson.name]: page }))}
        />
      ) : free ? (
        <FreeProof key={lesson.name} {...{ lesson, update, t, local }} draft={draft ?? { body: guided }} />
      ) : (
        <div key={lesson.name} class="spread detail tutor">
          <section class="sheet" aria-live="polite">
            {move ? (
              <>
                <div class="row">
                  <h2>{t('当前目标', 'Current goal')}</h2>
                  <button
                    class="plain end"
                    disabled={!answers.length}
                    onClick={() => advance(answers.slice(0, -1), { kind: 'undo', line: answers.at(-1) })}
                  >
                    {t('上一步', 'Step back')}
                  </button>
                </div>
                <div class="goal">⊢ {move.goal}</div>
                <p>{t(...move.ask)}</p>
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    tryLine(entry, 'typed');
                  }}
                >
                  <label>
                    {t('写下一行 Lean', 'Write the next Lean line')}
                    <input
                      value={entry}
                      autoComplete="off"
                      autoCapitalize="off"
                      spellcheck={false}
                      onInput={e => change({ entry: e.currentTarget.value, feedback: undefined })}
                    />
                  </label>
                  <button type="submit" disabled={!entry.trim()}>
                    {t('试这一行', 'Try this line')}
                  </button>
                </form>
                <Feedback exercise={exercise} move={move} t={t} />
                <Options exercise={exercise} move={move} lesson={lesson} t={t} tryLine={tryLine} change={change} />
              </>
            ) : (
              <>
                <h2>
                  {automated
                    ? t('已用自动化完成', 'Completed with automation')
                    : t('两个方向都证完了', 'Both directions proved')}
                </h2>
                <p>
                  {automated
                    ? t(
                        'grind 直接解决了原目标。重做本题可以练习逐步构造证明。',
                        'grind closed the original goal. Start over to practise constructing the proof step by step.',
                      )
                    : selected < 2
                      ? t(
                          'A 在并集中的位置决定用 Or.inl 还是 Or.inr。换一道题时先看清顺序。',
                          'The position of A determines whether to use Or.inl or Or.inr. Check the order when you change identities.',
                        )
                      : t(
                          '先排除被减集合里的两种可能，在原并集中保留一支。反过来用同一对否定逐支排除。',
                          'Exclude both parts of the subtracted union and keep the surviving branch. In reverse, use the same two exclusions to rule out the union.',
                        )}
                </p>
                {next >= 0 && (
                  <button class="primary" onClick={() => choose(next)}>
                    {t('下一题', 'Next identity')}
                  </button>
                )}
                <div class="row lesson-tools">
                  <button
                    class="plain"
                    onClick={() => advance(answers.slice(0, -1), { kind: 'undo', line: answers.at(-1) })}
                  >
                    {t('上一步', 'Step back')}
                  </button>
                  <button class="plain" onClick={() => change({ ...initial(selected), feedback: undefined })}>
                    {t('重做本题', 'Start this one over')}
                  </button>
                </div>
              </>
            )}
            {guided && guided !== draft?.body && (
              <button
                class="carry"
                onClick={() => {
                  update({ body: guided });
                  setMode('free');
                }}
              >
                {draft?.body
                  ? t('用这些步骤替换自由稿', 'Replace my draft with these steps')
                  : t('带上这些步骤，继续自由证明', 'Continue with these steps in the editor')}
              </button>
            )}
            <Trail events={exercise.events} t={t} />
          </section>
          <section class="paper">
            <h2>{t('你的证明', 'Your proof')}</h2>
            <pre>
              {'variable {α : Type*} (A B C : Set α)\n\n' + text}
              {move && <b>{'\n' + indent + '▍'}</b>}
            </pre>
            <button onClick={() => save(move ? 'Draft.lean' : 'MyProof.lean', mySource(lesson, answers, entry))}>
              {move ? t('下载当前草稿', 'Download current draft') : t('下载我的证明', 'Download my proof')}
            </button>
            <p>
              {move
                ? t(
                    '草稿保留已走过的步骤和输入框里的那一行。余下目标可在 Lean 中继续。',
                    'The draft includes the steps so far and your current input. Finish any open goals in Lean.',
                  )
                : t('下载的是你刚才完成的这条路线。', 'The download follows the proof path you just completed.')}
            </p>
            <div class="guide">
              <p>
                {t(
                  '分步练习匹配 Lean 预先核验的路线。切到自由证明后，可以编辑整份证明。',
                  'Guided practice uses paths checked in advance by Lean. Switch to the editor to write the full proof.',
                )}
              </p>
            </div>
            <details>
              <summary>{t('记号与参考证明', 'Notation and reference proofs')}</summary>
              <p>
                {t(
                  '差集 U ∖ V 包含属于 U 且不属于 V 的元素。change 展开成员条件，constructor 分开两个方向，rintro 拆出假设。',
                  'U ∖ V contains elements of U outside V. The guide uses change to unfold membership, constructor for the two directions, and rintro to unpack assumptions.',
                )}
              </p>
              <button onClick={() => save('SetSteps.lean', setSource())}>
                {t('下载四题参考证明', 'Download all four reference proofs')}
              </button>
            </details>
          </section>
        </div>
      )}
    </>
  );
}
showPage(t => <SetTutor t={t} />, 'sets');
