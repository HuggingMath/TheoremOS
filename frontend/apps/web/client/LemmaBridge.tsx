import { useEffect, useState } from 'preact/hooks';
import type { LemmaUse, ProofStep, PublicProof } from '../communityTypes';
import type { ProofCall } from './PublicProofRoom';
import { openProblems } from './openProblems';
import { impactLink } from './lemmaImpact';
import { researcherLink } from './ResearchProfile';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Language = 'zh' | 'en';
type IndexEntry = { problemId: string; count: number };
type Props = {
  language: Language;
  call: ProofCall;
  problemId: string;
  value?: LemmaUse;
  change: (value?: LemmaUse) => void;
};
const emptyCondition = () => ({ assumption: '', basis: '', checked: false });
const catalog = new Map(openProblems.map(problem => [problem.id, problem]));
const pinned = (problemId: string, stepId: string) => '#research-open-' + problemId + '@' + stepId;
export function LemmaPicker({ language, call, problemId, value, change }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [open, setOpen] = useState(!!value);
  const [options, setOptions] = useState<IndexEntry[]>();
  const [source, setSource] = useState(value?.problemId ?? '');
  const [steps, setSteps] = useState<ProofStep[]>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!open) return;
    let current = true;
    setFailed(false);
    setSteps(undefined);
    const read = async () => {
      if (!source) {
        const items = await call<IndexEntry[]>('/api/community/research/lemmas');
        if (current) setOptions(items.filter(item => item.problemId !== problemId && catalog.has(item.problemId)));
      } else {
        const proof = await call<PublicProof>('/api/community/research/' + source + '/proof');
        if (current) setSteps(proof.steps);
      }
    };
    void read().catch(() => {
      if (current) setFailed(true);
    });
    return () => {
      current = false;
    };
  }, [call, source, open, problemId, retry]);
  const available = steps?.filter(step => step.kind === 'lemma' && step.body && !step.supersededBy);
  const original = available?.find(step => step.id === value?.stepId);
  const reset = () => {
    change(undefined);
    setSource('');
    setOptions(undefined);
    setSteps(undefined);
  };
  const patch = (index: number, update: Partial<LemmaUse['conditions'][number]>) => {
    if (value)
      change({
        ...value,
        conditions: value.conditions.map((condition, order) =>
          index === order ? { ...condition, ...update } : condition,
        ),
      });
  };
  return (
    <div class="lemma-picker">
      <button class="community-link lemma-toggle" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="git-branch" />
        {value
          ? tx('跨题引理', 'Cross-problem lemma') +
            ' · ' +
            value.conditions.filter(item => item.checked).length +
            '/' +
            value.conditions.length
          : tx('引用其他问题的引理', 'Cite a lemma from another problem')}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} />
      </button>
      {open && (
        <div class="lemma-panel">
          {source && (
            <div class="lemma-row">
              <strong>{catalog.get(source)?.title[language] ?? source}</strong>
              <button class="community-link" type="button" onClick={reset}>
                {value ? tx('移除引用', 'Remove citation') : tx('换个问题', 'Change problem')}
              </button>
            </div>
          )}
          {failed ? (
            <div role="alert">
              {tx('无法读取公开引理。', 'Could not load public lemmas.')}{' '}
              <button class="community-link" type="button" onClick={() => setRetry(number => number + 1)}>
                {tx('重试', 'Retry')}
              </button>
            </div>
          ) : !source ? (
            options ? (
              options.length ? (
                <label>
                  {tx('来源问题', 'Source problem')}
                  <select value="" onChange={event => setSource(event.currentTarget.value)}>
                    <option value="" disabled>
                      {tx('选择有公开候选引理的问题', 'Choose a problem with public lemmas')}
                    </option>
                    {options.map(item => (
                      <option key={item.problemId} value={item.problemId}>
                        {catalog.get(item.problemId)!.title[language]} · {item.count}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <div role="status">
                  {tx('其他问题暂时没有可引用的公开引理。', 'No public lemmas from other problems are available yet.')}
                </div>
              )
            ) : (
              <div role="status">{tx('正在读取引理目录…', 'Loading lemma index…')}</div>
            )
          ) : !available ? (
            <div role="status">{tx('正在读取原文…', 'Loading source…')}</div>
          ) : value && !original ? (
            <div role="alert">
              {tx(
                '引用的版本已变更或撤回。请移除引用并重新核对。',
                'The cited version changed or was withdrawn. Remove it and check a current version.',
              )}
            </div>
          ) : !available.length ? (
            <div role="status">{tx('暂时没有可用引理。', 'No current lemmas.')}</div>
          ) : (
            available
              .filter(item => !value || item === original)
              .map(item => (
                <div key={item.id} class="lemma-preview">
                  <div class="lemma-row">
                    <a target="_blank" rel="noopener noreferrer" href={pinned(source, item.id)}>
                      #{steps!.indexOf(item) + 1} · <bdi>{item.author.name}</bdi> <Icon name="arrow-up-right" />
                    </a>
                    {!value && (
                      <button
                        class="community-link lemma-select"
                        type="button"
                        onClick={() => change({ problemId: source, stepId: item.id, conditions: [emptyCondition()] })}
                      >
                        {tx('引用此版本', 'Cite this version')}
                      </button>
                    )}
                  </div>
                  <Rich text={item.body} />
                </div>
              ))
          )}
          {value && (
            <>
              <div class="lemma-note">
                {tx(
                  '逐条写出原引理的假设和本题中的依据。尚未核对的条件会公开标记为待核对。',
                  'State each hypothesis and how it applies here. Unchecked conditions stay visibly open.',
                )}
              </div>
              {value.conditions.map((item, index) => (
                <div class="lemma-edit" key={index}>
                  <div class="lemma-row">
                    <b>
                      {tx('条件 ', 'Condition ')}
                      {index + 1}
                    </b>
                    {value.conditions.length > 1 && (
                      <button
                        class="community-link"
                        type="button"
                        onClick={() =>
                          change({ ...value, conditions: value.conditions.filter((_, order) => order !== index) })
                        }
                      >
                        {tx('移除', 'Remove')}
                      </button>
                    )}
                  </div>
                  <label>
                    {tx('原引理的假设', 'Original hypothesis')}
                    <input
                      required
                      maxLength={300}
                      value={item.assumption}
                      onInput={event => patch(index, { assumption: event.currentTarget.value, checked: false })}
                    />
                  </label>
                  <label>
                    {tx('本题依据或尚缺的论证', 'Justification or remaining gap')}
                    <textarea
                      required
                      rows={2}
                      maxLength={800}
                      value={item.basis}
                      onInput={event => patch(index, { basis: event.currentTarget.value, checked: false })}
                    />
                  </label>
                  <label class="lemma-check">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      disabled={!item.assumption.trim() || !item.basis.trim()}
                      onChange={event => patch(index, { checked: event.currentTarget.checked })}
                    />
                    {tx('我已核对这项条件', 'I checked this hypothesis')}
                  </label>
                </div>
              ))}
              {value.conditions.length < 6 && (
                <button
                  type="button"
                  class="community-link lemma-add"
                  onClick={() => change({ ...value, conditions: [...value.conditions, emptyCondition()] })}
                >
                  {tx('＋ 添加条件', '+ Add condition')}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
export function LemmaCitation({
  problemId,
  step,
  language,
  collaboration,
}: {
  problemId: string;
  step: ProofStep;
  language: Language;
  collaboration?: string;
}) {
  const use = step.lemmaUse;
  const origin = step.lemmaOrigin;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const own =
    step.kind === 'lemma' && step.body ? (
      <a class="lemma-join" href={impactLink({ problemId, stepId: step.id })}>
        <Icon name="git-branch" />
        {tx('查看本引理的跨题引用', 'Trace citations of this lemma')}
      </a>
    ) : null;
  if (!use || !origin) return own;
  const count = use.conditions.filter(item => item.checked).length;
  const outdated = origin.status !== 'current';
  const title = catalog.get(use.problemId)?.title[language] ?? use.problemId;
  return (
    <section class="lemma-cite" data-stale={outdated} aria-label={tx('跨题引理引用', 'Cross-problem lemma citation')}>
      <div class="lemma-row lemma-label">
        <b>
          <Icon name="git-branch" />
          {tx('跨题引用 · 候选引理', 'Cited candidate lemma')}
        </b>
        <span>
          {outdated
            ? tx('需重新核对', 'Recheck required')
            : tx('引用者自查 ', 'Self-check ') + count + ' / ' + use.conditions.length}
        </span>
      </div>
      <div class="lemma-origin">
        {origin.status === 'withdrawn' ? (
          <strong>
            {title} · {tx('原引理已撤回', 'Lemma withdrawn')}
          </strong>
        ) : (
          <>
            <a href={pinned(use.problemId, use.stepId)}>
              {title} · #{origin.number} <Icon name="arrow-up-right" />
            </a>
            {origin.author && (
              <a href={researcherLink(origin.author.id)}>
                <bdi>{origin.author.name}</bdi>
              </a>
            )}
          </>
        )}
      </div>
      {origin.status === 'revised' && origin.latestId && (
        <div class="lemma-warning">
          {tx(
            '原引理已有新版，当前引用仍指向旧版。',
            'A newer version exists. This citation still points to the earlier version.',
          )}{' '}
          <a href={pinned(use.problemId, origin.latestId)}>{tx('查看新版', 'Read latest')}</a>
        </div>
      )}
      <ol>
        {use.conditions.map((item, index) => (
          <li key={index} data-ok={item.checked && !outdated}>
            <div class="lemma-state">
              {outdated ? tx('需复核', 'Recheck') : item.checked ? tx('已核对', 'Checked') : tx('待核对', 'Open')}
            </div>
            <div>
              <strong>
                <Rich text={item.assumption} inline />
              </strong>
              <div>
                <Rich text={item.basis} />
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div class="lemma-row">
        <a class="lemma-join" href={impactLink(use)}>
          {tx('跨题引用图谱', 'Lemma citations')} <Icon name="git-branch" />
        </a>
        {own}
        {collaboration && (
          <a class="lemma-join" href={collaboration}>
            {tx('进入同行协作', 'Discuss this application')} <Icon name="arrow-right" />
          </a>
        )}
      </div>
    </section>
  );
}
