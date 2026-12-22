import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { researchDirections, type CheckOpinion, type ProofStep, type ReviewBranch } from '../communityTypes';
import { directionName } from './gapChecks';
import type { ProofGap } from './paperDiscussions';
import { ReviewBranches } from './ReviewBranches';
import { SubproblemForm } from './SubproblemForm';
import { checkMatrix, checkSubjects } from './checkMatrix';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Language = 'zh' | 'en';
export type OpinionDraft = { verdict: CheckOpinion['verdict'] | ''; reason: string };
const words = (language: Language) => ({
  supports: language === 'zh' ? '支持' : 'Support',
  objects: language === 'zh' ? '有异议' : 'Objection',
  open: language === 'zh' ? '待补证' : 'Needs proof',
});
const verdicts = ['supports', 'objects', 'open'] as const;
export function OpinionFields({
  language,
  step,
  value,
  onChange,
}: {
  language: Language;
  step: ProofStep;
  value?: OpinionDraft[];
  onChange: (next?: OpinionDraft[]) => void;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const subjects = checkSubjects(step);
  const labels = words(language);
  if (!subjects.length) return null;
  return (
    <div class="joint-input">
      <button
        type="button"
        class="community-link joint-toggle"
        aria-expanded={!!value}
        onClick={() => onChange(value ? undefined : subjects.map(() => ({ verdict: '', reason: '' })))}
      >
        <Icon name="list-checks" />
        {value ? tx('移除逐项意见', 'Remove findings') : tx('添加逐项意见', 'Add findings')} · {subjects.length}
      </button>
      {value &&
        subjects.map((subject, index) => {
          const opinion = value[index]!;
          const update = (patch: Partial<OpinionDraft>) =>
            onChange(value.map((item, position) => (index === position ? { ...item, ...patch } : item)));
          return (
            <div class="joint-question" key={index}>
              <strong>
                {index + 1}. <Rich text={subject} inline />
              </strong>
              <div class="joint-choices" role="group" aria-label={tx('条件 ', 'Condition ') + (index + 1)}>
                {verdicts.map(verdict => (
                  <button
                    key={verdict}
                    type="button"
                    data-verdict={verdict}
                    aria-pressed={opinion.verdict === verdict}
                    onClick={() => update({ verdict })}
                  >
                    {labels[verdict]}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                required
                maxLength={800}
                aria-label={tx('判断依据 ', 'Reason ') + (index + 1)}
                value={opinion.reason}
                onInput={event => update({ reason: event.currentTarget.value })}
                placeholder={tx(
                  '写出依据、反例或仍缺少的估计。',
                  'Give a justification, counterexample or missing estimate.',
                )}
              />
            </div>
          );
        })}
    </div>
  );
}
export function JointCheckBoard({
  language,
  step,
  steps,
  base,
  numbers,
  branches = [],
  reviewBranchId,
  signed,
  busy,
  write,
  refresh,
  identity,
  login,
}: {
  language: Language;
  step: ProofStep;
  steps: ProofStep[];
  base: string;
  numbers: Map<string, number>;
  branches?: ProofGap[];
  reviewBranchId?: string;
  signed: boolean;
  busy: boolean;
  identity: ComponentChildren;
  login: string;
  write: (data: Record<string, unknown>, publishing: boolean) => Promise<boolean | undefined>;
  refresh: () => void;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const focused = reviewBranchId
    ? branches.find(gap => gap.step.id === reviewBranchId)?.step.reviewBranch?.condition
    : undefined;
  const [choice, setChoice] = useState<number | undefined>(focused);
  const selectedRow = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focused === undefined) return;
    const frame = requestAnimationFrame(() => {
      selectedRow.current?.focus({ preventScroll: true });
      selectedRow.current?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [focused]);
  const [draft, setDraft] = useState<ReviewBranch>();
  const { authors, rows } = checkMatrix(step, steps);
  if (!authors.length && !draft && !branches.length) return null;
  const states = {
    agree: tx('一致支持', 'All support'),
    split: tx('有分歧', 'Disagreement'),
    concern: tx('有异议', 'Objection'),
    open: tx('待补证', 'Needs proof'),
    single: tx('单人支持', 'One in support'),
    empty: tx('待判断', 'Awaiting review'),
  };
  const labels = words(language);
  const preferred = rows.findIndex(row => row.state === 'split' || row.state === 'concern');
  const pending = rows.findIndex(item => item.finding);
  const selected = draft?.condition ?? choice ?? (preferred < 0 ? Math.max(0, pending) : preferred);
  const row = rows[selected]!;
  const related = branches.filter(gap => gap.step.reviewBranch?.condition === selected);
  const options = researchDirections.filter(
    direction => !related.some(gap => gap.step.reviewBranch?.direction === direction),
  );
  const finding = row.finding;
  const current =
    draft &&
    options.includes(draft.direction) &&
    row.entries.some(({ result, opinion }) => result.id === draft.findingId && opinion.verdict !== 'supports');
  return (
    <section class="joint-board" aria-label={tx('联合复核工作台', 'Joint review desk')}>
      <div class="joint-title">
        <strong>{tx('联合复核', 'Joint review')}</strong>
        <span>
          {tx(
            authors.length + ' 人提交 · ' + rows.length + ' 项判断',
            authors.length + ' reviewers · ' + rows.length + ' items',
          )}
        </span>
      </div>
      <div class="joint-matrix" role="group" aria-label={tx('逐项比较', 'Compare findings')}>
        {rows.map((item, index) => (
          <button
            key={index}
            type="button"
            class="joint-row"
            ref={index === focused ? selectedRow : undefined}
            aria-pressed={selected === index}
            disabled={!!draft && index !== selected}
            onClick={() => setChoice(index)}
          >
            <span class="joint-index">{String(index + 1).padStart(2, '0')}</span>
            <span class="joint-subject">
              <Rich text={item.subject} inline />
              {branches.some(gap => gap.step.reviewBranch?.condition === index) && (
                <span class="joint-marker" aria-label={tx('含研究分支', 'Has branches')}>
                  <Icon name="git-branch" />
                </span>
              )}
            </span>
            <span class="joint-strip" aria-hidden="true">
              {item.entries.map(({ result, opinion }) => (
                <i key={result.id} data-verdict={opinion.verdict} />
              ))}
            </span>
            <span class="joint-state" data-verdict={item.state}>
              {states[item.state]}
            </span>
            <Icon name="chevron-right" />
          </button>
        ))}
      </div>
      <div class="joint-evidence" aria-live="polite">
        {row.entries.map(({ result, opinion }) => (
          <article key={result.id}>
            <div>
              <a href={base + '@' + result.id}>
                <bdi>{result.author.name}</bdi> · #{numbers.get(result.id)} <Icon name="arrow-up-right" />
              </a>
              <strong data-verdict={opinion.verdict}>{labels[opinion.verdict]}</strong>
            </div>
            <div class="joint-reason">
              <Rich text={opinion.reason} />
            </div>
          </article>
        ))}
      </div>
      {(related.length > 0 || draft || (finding && !step.supersededBy && options.length > 0)) && (
        <div class="joint-branches">
          <ReviewBranches {...{ language, base, numbers }} parent={step} branches={related} />
          {draft ? (
            <SubproblemForm
              {...{ language, identity, refresh }}
              concern={current ? { condition: row.subject } : undefined}
              disabled={busy}
              direction={
                <div class="branch-options" role="group" aria-label={tx('研究方向', 'Research direction')}>
                  {options.map(direction => (
                    <button
                      type="button"
                      key={direction}
                      aria-pressed={draft.direction === direction}
                      onClick={() => setDraft({ ...draft, direction })}
                    >
                      {directionName(direction, language)}
                    </button>
                  ))}
                </div>
              }
              publish={data => write({ action: 'createReviewBranch', id: step.id, ...draft, ...data }, true)}
              cancel={() => setDraft(undefined)}
            />
          ) : (
            finding &&
            !step.supersededBy &&
            options.length > 0 &&
            (signed ? (
              <button
                type="button"
                class="branch-start"
                disabled={busy}
                onClick={() =>
                  setDraft({
                    checkId: step.check!.id,
                    condition: selected,
                    direction: options[0]!,
                    findingId: finding.id,
                  })
                }
              >
                <Icon name="git-branch" />
                {related.length
                  ? tx('探索其他方向', 'Explore another direction')
                  : tx('发起研究分支', 'Start a research branch')}
              </button>
            ) : (
              <a class="branch-start" href={login}>
                <Icon name="git-branch" />
                {tx('登录后发起研究分支', 'Sign in to start a branch')}
              </a>
            ))
          )}
        </div>
      )}
      <p class="joint-foot">
        {tx(
          '仅汇总本轮每人的最新逐项意见。意见一致不代表证明成立。',
          'Latest itemized findings per reviewer in this round. Agreement does not establish a proof.',
        )}
      </p>
    </section>
  );
}
export function OpinionRecord({ step, parent, language }: { step: ProofStep; parent?: ProofStep; language: Language }) {
  if (!step.checkOpinions?.length) return null;
  const labels = words(language);
  return (
    <details class="joint-record">
      <summary>
        {language === 'zh' ? '逐项复核意见' : 'Review findings'} · {step.checkOpinions.length}
      </summary>
      {step.checkOpinions.map((opinion, index) => {
        const assumption = parent?.lemmaUse?.conditions[index]?.assumption;
        return (
          <div key={index}>
            <strong data-verdict={opinion.verdict}>
              {index + 1}. {labels[opinion.verdict]}
            </strong>{' '}
            {assumption && <Rich text={assumption} inline />}
            <div class="joint-reason">
              <Rich text={opinion.reason} />
            </div>
          </div>
        );
      })}
    </details>
  );
}
