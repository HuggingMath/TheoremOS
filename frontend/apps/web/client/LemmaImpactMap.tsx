import { useEffect, useMemo, useState } from 'preact/hooks';
import type { LemmaImpactNode } from '../communityTypes';
import type { ProofCall } from './PublicProofRoom';
import { impactNetwork, impactKey } from './lemmaImpact';
import { openProblems } from './openProblems';
import { researcherLink } from './ResearchProfile';
import { Icon } from './ui/Icon';
import { Rich } from './richText';

type Props = { language: 'zh' | 'en'; call?: ProofCall; problemId?: string; stepId?: string };
const catalog = new Map(openProblems.map(problem => [problem.id, problem]));
const proof = (problemId: string, id: string) => '#research-open-' + problemId + '@' + id;
const pageSize = 4;
export function LemmaImpactMap({ language, call, problemId, stepId }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [data, setData] = useState<LemmaImpactNode[] | null>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!call) return;
    let active = true;
    setData(undefined);
    call<LemmaImpactNode[]>('/api/community/research/lemma-impact')
      .then(items => {
        if (active) setData(items);
      })
      .catch(() => {
        if (active) setData(null);
      });
    return () => {
      active = false;
    };
  }, [call, retry]);
  const graph = useMemo(() => impactNetwork(data ?? []), [data]);
  const source =
    graph.origins.find(item => item.problemId === problemId && item.stepId === stepId) ??
    graph.origins.find(item => item.problemId === problemId && item.latestId === stepId);
  const related =
    problemId && !stepId ? data?.find(item => item.problemId === problemId && item.citation)?.citation : undefined;
  const root =
    source ??
    (!stepId
      ? (graph.origins.find(item => item.problemId === problemId) ??
        graph.origins.find(item => related && impactKey(item) === impactKey(related)) ??
        (!problemId ? graph.origins[0] : undefined))
      : undefined);
  const origin = problemId && catalog.get(problemId);
  const title = (item: LemmaImpactNode) => catalog.get(item.problemId)?.title[language] ?? item.problemId;
  return (
    <section class="impact-map">
      <div class="impact-top">
        <a href={origin ? '#research-open-' + origin.id + '@discussion' : '#research'}>
          <Icon name="arrow-left" />
          {origin ? origin.title[language] : tx('开放问题', 'Open problems')}
        </a>
        {call && data && (
          <button type="button" onClick={() => setRetry(retry + 1)}>
            <Icon name="refresh-cw" />
            {tx('刷新', 'Refresh')}
          </button>
        )}
      </div>
      <div class="impact-heading">
        <h1>{tx('跨题引用图谱', 'Lemma citations')}</h1>
        {data && graph.origins.length > 0 && (
          <select
            aria-label={tx('选择引理版本', 'Choose a lemma version')}
            value={root ? impactKey(root) : ''}
            onChange={event => {
              location.hash = '#research-impact@' + event.currentTarget.value;
            }}
          >
            {!root && (
              <option value="" disabled>
                {tx('浏览其他引理', 'Browse other lemmas')}
              </option>
            )}
            {graph.origins.map(item => (
              <option key={impactKey(item)} value={impactKey(item)}>
                {title(item)} · #{item.number} ·{' '}
                {item.status === 'withdrawn' ? tx('已撤回', 'Withdrawn') : item.authors[0]?.name}
                {item.status === 'revised' ? tx('（旧版）', ' (earlier)') : ''}
              </option>
            ))}
          </select>
        )}
      </div>
      {!call ? (
        <p role="status">{tx('公开共证功能暂未开放。', 'Public proofs are unavailable.')}</p>
      ) : data === undefined ? (
        <p role="status">{tx('正在追踪公开引用…', 'Tracing public citations…')}</p>
      ) : data === null ? (
        <div class="impact-message" role="alert">
          {tx('未能读取公开引用。', 'Could not load public citations.')}{' '}
          <button type="button" onClick={() => setRetry(retry + 1)}>
            {tx('重试', 'Retry')}
          </button>
        </div>
      ) : !root ? (
        <div class="impact-message">
          <Icon name="git-branch" />
          <h2>
            {stepId
              ? tx('这条引理暂无跨题引用', 'No cross-problem citations for this lemma')
              : tx('暂未找到相关的跨题引用', 'No cross-problem citations yet')}
          </h2>
          <p>
            {tx(
              '在共证讨论中发表推导时，选择「引用其他问题的引理」并列出适用条件。公开发布后，引用路径会出现在这里。',
              'When drafting a proof, cite a lemma from another problem and list its hypotheses. The path appears here after publication.',
            )}
          </p>
          <a href={origin ? '#research-open-' + origin.id + '@discussion' : '#research'}>
            {origin ? tx('返回共证讨论', 'Back to discussion') : tx('浏览开放问题', 'Explore open problems')}{' '}
            <Icon name="arrow-right" />
          </a>
        </div>
      ) : (
        <ImpactView key={impactKey(root)} {...{ root, graph, title, tx }} />
      )}
    </section>
  );
}
function ImpactView({
  root,
  graph,
  title,
  tx,
}: {
  root: LemmaImpactNode;
  graph: ReturnType<typeof impactNetwork>;
  title: (item: LemmaImpactNode) => string;
  tx: (zh: string, en: string) => string;
}) {
  const { targets, via, pathTo, direct, problems } = useMemo(() => graph.trace(root), [graph, root]);
  const [mode, setMode] = useState<'all' | 'direct' | 'indirect'>('all');
  const [selected, setSelected] = useState(0);
  const filtered = mode === 'all' ? targets : mode === 'direct' ? targets.slice(0, direct) : targets.slice(direct);
  const current = filtered[selected]!;
  const page = Math.floor(selected / pageSize);
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const path = pathTo(current);
  const first = path[1]!;
  const citation = first.citation!;
  const people = (authors: LemmaImpactNode['authors']) =>
    authors.map(person => (
      <a href={researcherLink(person.id)} key={person.id}>
        <bdi>{person.name}</bdi>
      </a>
    ));
  const stale = root.status !== 'current';
  const label = (item: LemmaImpactNode) => title(item) + ' · #' + item.number;
  const modes = [
    ['all', tx('全部推导', 'All'), targets.length],
    ['direct', tx('直接引用', 'Direct'), direct],
    ['indirect', tx('间接依赖', 'Indirect'), targets.length - direct],
  ] as const;
  return (
    <>
      <div class="impact-controls">
        <div role="group" aria-label={tx('按依赖关系筛选', 'Filter by dependency')}>
          {modes.map(([key, name, count]) => (
            <button
              key={key}
              type="button"
              aria-pressed={mode === key}
              disabled={!count}
              onClick={() => {
                setMode(key);
                setSelected(0);
              }}
            >
              {name} <span>{count}</span>
            </button>
          ))}
        </div>
        <span>
          {tx(
            '涉及 ' + problems + ' 个下游问题',
            problems === 1 ? '1 downstream problem' : problems + ' downstream problems',
          )}
        </span>
      </div>
      <div class="impact-figure" data-stale={stale}>
        <div class="impact-origin">
          <div class="impact-source">
            <Icon name="git-branch" />
            {tx('候选引理', 'Candidate lemma')} · #{root.number}
          </div>
          <h2>{title(root)}</h2>
          {root.status === 'withdrawn' ? (
            <p>{tx('原引理已撤回，相关推导需要复核。', 'The cited lemma was withdrawn. Recheck dependent steps.')}</p>
          ) : (
            <>
              <div class="impact-math">
                <Rich text={root.excerpt} />
              </div>
              <div class="impact-people">
                {people(root.authors)}
                <a href={proof(root.problemId, root.stepId)}>
                  {tx('引用原文', 'Cited version')} <Icon name="arrow-up-right" />
                </a>
              </div>
              {root.latestId && (
                <a class="impact-revised" href={proof(root.problemId, root.latestId)}>
                  {tx('原文已修订 · 查看新版', 'Revised · Read latest')} <Icon name="arrow-right" />
                </a>
              )}
              {!!root.checkers?.length && (
                <div class="impact-people">
                  {tx('复核中', 'Checking')} {people(root.checkers)}
                </div>
              )}
            </>
          )}
        </div>
        <div class="impact-branches" style={{ '--impact-rows': visible.length }}>
          <svg
            class="impact-lines"
            aria-hidden="true"
            viewBox={'0 0 160 ' + visible.length * 86}
            preserveAspectRatio="none"
          >
            {visible.map((item, index) => {
              const start = visible.length * 43;
              const end = index * 86 + 43;
              return (
                <path
                  key={impactKey(item)}
                  data-active={item === current}
                  stroke-dasharray={via.get(item) === root ? undefined : '5 5'}
                  d={'M 9 ' + start + ' C 78 ' + start + ' 80 ' + end + ' 160 ' + end}
                />
              );
            })}
            <circle cx="9" cy={visible.length * 43} r="8" />
            <circle cx="9" cy={visible.length * 43} r="3" />
          </svg>
          {visible.map((item, index) => (
            <button
              type="button"
              key={impactKey(item)}
              class="impact-target"
              data-indirect={via.get(item) !== root}
              aria-pressed={current === item}
              onClick={() => setSelected(page * pageSize + index)}
            >
              <span>
                <strong>{label(item)}</strong>
                <small>
                  {via.get(item) === root ? tx('直接引用', 'Direct') : tx('间接依赖', 'Indirect')} ·{' '}
                  <bdi>{item.authors[0]?.name}</bdi>
                  {!!item.checkers?.length && tx(' · 复核中', ' · In review')}
                </small>
              </span>
              <Icon name="chevron-right" />
            </button>
          ))}
        </div>
      </div>
      {filtered.length > pageSize && (
        <div class="impact-pages">
          <button type="button" disabled={!page} onClick={() => setSelected((page - 1) * pageSize)}>
            {tx('上一页', 'Previous')}
          </button>
          {page + 1} / {Math.ceil(filtered.length / pageSize)}
          <button
            type="button"
            disabled={(page + 1) * pageSize >= filtered.length}
            onClick={() => setSelected((page + 1) * pageSize)}
          >
            {tx('下一页', 'Next')}
          </button>
        </div>
      )}
      <section class="impact-detail" aria-live="polite">
        <div class="impact-chain">
          {path.map((item, index) => (
            <span key={impactKey(item)}>
              {index > 0 && <Icon name="arrow-right" />}
              {item.status === 'withdrawn' ? (
                label(item)
              ) : (
                <a href={proof(item.problemId, item.stepId)}>{label(item)}</a>
              )}
            </span>
          ))}
        </div>
        <div class="impact-note">
          <div>
            <h2>
              {tx('下游推导', 'Dependent step')} · #{current.number}
            </h2>
            <div class="impact-math">
              <Rich text={current.excerpt} />
            </div>
            <div class="impact-people">
              {tx('作者', 'By')} {people(current.authors)}
            </div>
            {current.checkers && (
              <div class="impact-people">
                {current.checkers.length ? tx('复核中', 'Checking') : tx('复核邀请已开放', 'Open for review')}{' '}
                {people(current.checkers)}
              </div>
            )}
            {!!current.reviewers?.length && (
              <div class="impact-people">
                {tx('已评议', 'Reviewed by')} {people(current.reviewers)}
              </div>
            )}
          </div>
          <div class="impact-check" data-alert={stale || !!citation.pending}>
            <h2>
              {stale
                ? tx('引用条件需复核', 'Recheck hypotheses')
                : tx('引用者自查', 'Self-check') + ' · ' + citation.checked + ' / ' + citation.total}
            </h2>
            {stale ? (
              <p>
                {root.status === 'withdrawn'
                  ? tx(
                      '原引理已撤回，请重新确认这条路径中的依据。',
                      'The cited lemma was withdrawn. Revisit the basis of this path.',
                    )
                  : tx(
                      '引用指向旧版，请对照新版重新核对适用条件。',
                      'The citation points to an earlier version. Compare its hypotheses with the latest one.',
                    )}
              </p>
            ) : citation.pending ? (
              <div class="impact-math">
                <Rich text={citation.pending} />
              </div>
            ) : (
              <p>
                {tx(
                  '引用者已逐项自查，尚需独立判断。',
                  'The citing author checked each hypothesis. Independent assessment is still needed.',
                )}
              </p>
            )}
            <a href={proof(first.problemId, first.stepId)}>
              {tx('查看直接引用', 'Read direct citation')} · #{first.number} <Icon name="arrow-up-right" />
            </a>
          </div>
        </div>
        <a class="impact-action" href={'#research-open-' + current.problemId + '@collaboration-' + current.stepId}>
          {tx('进入同行协作', 'Discuss this step')} <Icon name="arrow-right" />
        </a>
      </section>
    </>
  );
}
