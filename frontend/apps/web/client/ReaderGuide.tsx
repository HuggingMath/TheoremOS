import { useMemo, useState } from 'preact/hooks';
import { locale } from '../i18nLocale';
import type { ResearchFeedback, ResearchProjectDetail, ResearchStatementVersion } from '../researchProjectTypes';
import { ReaderComposer, ReviewQuestion } from './ReaderComposer';
import {
  explanationKinds,
  guideKinds,
  postHash,
  questionAttempts,
  type ReaderAttempt,
  type ExplanationKind,
} from './readerThreads';
import { GuideParagraph } from './GuideDraftEditor';
import { discussionPrompt, guideParts, type GuideContext } from './guideDraft';
import { guideChapters, quantifierSteps, readingSymbols, type ReadingDeclaration } from './readingGuide';
import { RichProse } from './richText';

const en = locale === 'en';
const tr = (zh: string, english: string) => (en ? english : zh);
const prompts: Record<ExplanationKind, string> = {
  intuition: tr(
    '用熟悉的对象解释目标。哪些量先固定？哪些量可以随之改变？',
    'Explain the goal in familiar terms. What is fixed first and what may depend on it?',
  ),
  notation: tr(
    '选一个符号或术语，给出定义，并说明在这一步怎样使用。',
    'Define a symbol or term and show how it is used here.',
  ),
  example: tr(
    '先给一组满足假设的数据，让读者试算。再写出关键计算，解释结果能说明什么，还有哪一步需要一般论证。',
    'Choose inputs satisfying the hypotheses, work through the calculation and explain what it illustrates.',
  ),
  approach: tr(
    '算例中哪一步可以推广？写出依靠的条件，以及它怎样推出上一级结论。',
    'Which step in the example might generalize? Explain what it requires and how it would yield the parent claim.',
  ),
  obstacle: tr(
    '目前能推到哪一行？写出下一步想得到的式子，指出还缺什么。',
    'What is the last justified step? Write the next desired formula and identify the missing argument.',
  ),
  firstStep: tr(
    '从上面的难点中选一步，给出具体数据、第一步提示，以及读者可以交回的一行计算或遇到的障碍。',
    'Pick one step in the gap. Give its inputs, an initial hint and the calculation or difficulty to report.',
  ),
};
const label = (kind: ExplanationKind) => explanationKinds[kind][en ? 1 : 0];

export function ExerciseActions({
  questions,
  attempts,
  discuss,
  example,
}: {
  questions: readonly string[];
  attempts: ReaderAttempt[];
  discuss: (text: string, question?: boolean) => void;
  example?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(3);
  const matches = questionAttempts(attempts, questions);
  return (
    <div class="exercise-actions">
      <button type="button" class="discuss-step" onClick={() => discuss(questions[en ? 1 : 0]!, true)}>
        {example ? tr('带着算例写留言', 'Discuss this example') : tr('写下我的尝试', 'Write up my attempt')} ↓
      </button>
      {matches.length > 0 && (
        <details class="exercise-attempts" onToggle={event => setOpen(event.currentTarget.open)}>
          <summary>
            {tr('查看同题尝试', 'Attempts at this question')} · {matches.length}
          </summary>
          {open && (
            <>
              {matches.slice(0, count).map(({ row, answer, check, replies }) => (
                <div class="exercise-attempt" key={row.entry.id}>
                  <div class="work-bar">
                    <strong>{row.entry.author.displayName}</strong>
                    <span>
                      {replies
                        ? replies + tr(' 条回复', replies === 1 ? ' reply' : ' replies')
                        : tr('暂无回复', 'No replies yet')}
                    </span>
                  </div>
                  <RichProse text={answer} />
                  {check && <ReviewQuestion check={check} />}
                  <a href={postHash(row)}>
                    {replies ? tr('阅读讨论并回复', 'Read and reply') : tr('回复这条尝试', 'Reply to this attempt')} →
                  </a>
                </div>
              ))}
              {matches.length > count && (
                <button type="button" onClick={() => setCount(value => value + 3)}>
                  {tr('查看更多尝试', 'Show more attempts')}
                </button>
              )}
            </>
          )}
        </details>
      )}
    </div>
  );
}

type NotesProps = GuideContext & {
  attempts: ReaderAttempt[];
  discuss: (text: string, question?: boolean) => void;
  project: ResearchProjectDetail;
  source?: string;
  url: string;
  published: (entry: ResearchFeedback) => void;
};

export function GuideNotes({
  attempts,
  discuss,
  project,
  version,
  rows,
  work,
  subject,
  source,
  url,
  published,
  details,
  lines,
  tasks,
}: NotesProps) {
  const [editing, setEditing] = useState<ExplanationKind | 'guide'>();
  const [chosen, setChosen] = useState<ExplanationKind>();
  const [posted, setPosted] = useState('');
  const { chapters, available, article } = guideChapters(rows, work, version, project.owner.id);
  const first = available[0];
  const current = chosen && chapters.has(chosen) ? chosen : undefined;
  const readingAll = !current && available.length > 1;
  const visible = current ? [current] : available;
  const recaps: ExplanationKind[] = [];
  if (current === 'approach' || current === 'obstacle' || current === 'firstStep') recaps.push('example');
  if (current === 'firstStep') recaps.push('obstacle');
  const hasGuide = [...visible, ...recaps].some(kind => chapters.get(kind)?.some(row => row.action === 'guide'));
  const sourceLines = useMemo(() => (hasGuide ? version.source.split('\n') : []), [hasGuide, version.source]);
  return (
    <div class="guide-notes">
      <div class="work-bar">
        {first && <strong>{tr('协作讲解', 'Explanations')}</strong>}
        <div class="guide-tools">
          <button
            type="button"
            aria-expanded={editing === 'guide'}
            onClick={() => setEditing(editing === 'guide' ? undefined : 'guide')}
          >
            {editing === 'guide' ? tr('收起草稿', 'Close draft') : tr('AI 生成讲解', 'Generate with AI')}
          </button>
          <button
            type="button"
            aria-expanded={!!editing && editing !== 'guide'}
            onClick={() => setEditing(editing && editing !== 'guide' ? undefined : (current ?? first ?? 'intuition'))}
          >
            {editing && editing !== 'guide'
              ? tr('收起编辑', 'Close editor')
              : tr('＋ 补充讲解', '＋ Add an explanation')}
          </button>
        </div>
      </div>
      {first && (
        <>
          {available.length > 1 && (
            <div class="guide-options" role="group" aria-label={tr('选择讲解', 'Choose an explanation')}>
              <button type="button" aria-pressed={readingAll} onClick={() => setChosen(undefined)}>
                {tr('全文', 'Full guide')}
              </button>
              {available.map(kind => (
                <button key={kind} type="button" aria-pressed={kind === current} onClick={() => setChosen(kind)}>
                  {label(kind)}
                </button>
              ))}
            </div>
          )}
          {recaps.map(kind => {
            const recap = chapters.get(kind)?.[0];
            if (!recap) return null;
            return (
              <details key={kind + recap.entry.id} class="guide-recap">
                <summary>
                  {kind === 'example'
                    ? tr('回看全文中的算例', 'Revisit the worked example')
                    : tr('这一步要核对哪个难点？', 'Which gap does this check address?')}{' '}
                  · {recap.entry.author.displayName}
                  {recap.action === 'guide' && tr(' · AI 辅助', ' · AI-assisted')}
                </summary>
                {recap.action === 'guide' ? (
                  <GuideParagraph
                    kind={kind}
                    preview
                    text={recap.body}
                    source={sourceLines}
                    tasks={tasks}
                    work={work}
                  />
                ) : (
                  <RichProse text={recap.body} />
                )}
              </details>
            );
          })}
          {visible.map(kind => {
            const notes = chapters.get(kind)!;
            return (
              <div key={kind} class="guide-chapter">
                {readingAll && <h3>{label(kind)}</h3>}
                {notes.map(({ entry, body, action }, i) => {
                  const content = (
                    <>
                      {action === 'guide' ? (
                        <GuideParagraph kind={kind} text={body} source={sourceLines} tasks={tasks} work={work} />
                      ) : (
                        <RichProse text={body} />
                      )}
                      {(kind === 'example' || kind === 'firstStep') && (
                        <ExerciseActions
                          example={kind === 'example'}
                          questions={explanationKinds[kind].map(
                            name =>
                              name +
                              ' · ' +
                              entry.author.displayName +
                              '\n' +
                              (action === 'guide' ? discussionPrompt(kind, body) : body),
                          )}
                          attempts={attempts}
                          discuss={discuss}
                        />
                      )}
                    </>
                  );
                  const byline = (
                    <>
                      {entry.author.displayName} {action === 'guide' && tr('· AI 辅助', '· AI-assisted')}{' '}
                      {entry.id === posted && <span role="status">{tr('已公开发布', 'Published')}</span>}
                    </>
                  );
                  return i === 0 ? (
                    <div key={entry.id} class="guide-note">
                      {(!readingAll || article?.entry.id !== entry.id || kind === available[0]) && (
                        <small>{byline}</small>
                      )}
                      {content}
                    </div>
                  ) : (
                    <details key={entry.id}>
                      <summary>{byline}</summary>
                      {content}
                    </details>
                  );
                })}
              </div>
            );
          })}
        </>
      )}
      {editing && (
        <div class="guide-editor">
          {editing !== 'guide' && (
            <>
              <label class="road-field">
                {tr('想解释什么？', 'What would you like to explain?')}
                <select value={editing} onChange={e => setEditing(e.currentTarget.value as ExplanationKind)}>
                  {guideKinds.map(kind => (
                    <option key={kind} value={kind}>
                      {label(kind)}
                    </option>
                  ))}
                </select>
              </label>
              <p>{prompts[editing]}</p>
            </>
          )}
          <ReaderComposer
            key={editing}
            work={work}
            intent={{ action: editing }}
            guide={
              editing === 'guide'
                ? { version, work, subject, details, lines, rows, tasks, ownerId: project.owner.id }
                : undefined
            }
            subject={subject}
            projectId={project.id}
            versionId={version.id}
            source={source}
            url={url}
            hint={tr('可写文字和 LaTeX 公式。', 'Text and LaTeX are supported.')}
            done={entry => {
              if (entry) {
                published(entry);
                if (editing === 'guide') {
                  const sections = guideParts(entry.text);
                  setChosen(Object.keys(sections).length === 1 ? guideKinds.find(k => sections[k]) : undefined);
                } else setChosen(editing);
                setPosted(entry.id);
              }
              setEditing(undefined);
            }}
          />
        </div>
      )}
    </div>
  );
}

export function DeclarationGuide({ item }: { item: ReadingDeclaration }) {
  const steps = item.signature ? quantifierSteps(item.signature, en) : [];
  return (
    <div class="declaration-guide">
      <a href={'#L' + item.line}>
        <code>{item.qualifiedName}</code> · L{item.line} ↗
      </a>
      {item.doc && <RichProse text={item.doc} />}
      {steps.length ? (
        <ol class="guide-order">
          {steps.map(({ choice, meaning }, i) => (
            <li key={i}>
              {meaning} <code>{choice}</code>
            </li>
          ))}
        </ol>
      ) : (
        item.signature && <pre tabIndex={0}>{item.signature}</pre>
      )}
    </div>
  );
}

export function ReadingGuide({
  project,
  version,
  outline,
}: {
  project: ResearchProjectDetail;
  version: ResearchStatementVersion;
  outline: ReadingDeclaration[];
}) {
  const targets = outline.filter(item => item.target);
  const definitions = outline.filter(item => ['definition', 'structure', 'axiom'].includes(item.kind));
  const symbols = readingSymbols(
    [version.statement, ...(version.assumptions ?? []), ...targets.map(item => item.signature)].join('\n'),
    en,
  );
  const context = project.description?.trim();
  return (
    <section id="guide" class="reading-guide">
      <h2 id="claim">{tr('要解决什么问题？', 'What is the question?')}</h2>
      <RichProse text={version.statement} />
      {!!version.assumptions?.length && (
        <div class="guide-premises">
          <strong>{tr('已知条件', 'Assumptions')}</strong>
          <ul>
            {version.assumptions.map((a, i) => (
              <li key={i}>
                <RichProse text={a} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {context && context !== version.statement.trim() && context !== project.title.trim() && (
        <details open={context.length < 310}>
          <summary>{tr('项目背景', 'Project background')}</summary>
          <RichProse text={context} />
        </details>
      )}
      {symbols.length > 0 && (
        <details>
          <summary>
            {tr('读懂式子里的符号', 'Reading the symbols')} · {symbols.map(s => s.symbol).join('  ')}
          </summary>
          <dl class="guide-symbols">
            {symbols.map(s => (
              <div key={s.symbol}>
                <dt>{s.symbol}</dt>
                <dd>{s.meaning}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      {definitions.length > 0 && (
        <details>
          <summary>
            {tr('定义与公理', 'Definitions and axioms')} · {definitions.length}
          </summary>
          {definitions.map(item => (
            <DeclarationGuide key={item.line} item={item} />
          ))}
        </details>
      )}
      {targets.length > 0 && (
        <details
          open={targets.length === 1 && !!targets[0]?.signature && quantifierSteps(targets[0].signature, en).length > 0}
        >
          <summary>
            {tr('对照 Lean 命题', 'Compare with the Lean statement')} · {targets.length}
          </summary>
          {targets.map(item => (
            <DeclarationGuide key={item.line} item={item} />
          ))}
        </details>
      )}
      <div class="reader-links">
        <a href="#roadmap">{tr('从哪一步开始？', 'Where can I start?')} ↓</a>
        <a href="#lemmas">{tr('查看或提出引理', 'Browse or propose lemmas')}</a>
      </div>
    </section>
  );
}
