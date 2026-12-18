import { useEffect, useMemo, useState } from 'preact/hooks';
import type { MethodRecord } from '../communityTypes';
import { openProblems, fields } from './openProblems';
import type { ProofCall } from './PublicProofRoom';
import { methodGraph, methodLink } from './methodGraph';
import { researcherLink } from './ResearchProfile';
import { reviewLink } from './proofReviews';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = { language: 'zh' | 'en'; method?: string; problemId?: string; call?: ProofCall };
const pageSize = 5;
function methodSource(record: MethodRecord) {
  const base = '#research-open-' + record.problemId;
  if (record.kind === 'review') return reviewLink(base, 'all', record.stepId, record.authors[0]!.id);
  return base + '@collaboration-' + record.stepId;
}
export function MethodAtlas({ language, method, problemId, call }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [records, setRecords] = useState<MethodRecord[] | null>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!call) return;
    let current = true;
    setRecords(undefined);
    call<MethodRecord[]>('/api/community/research/methods')
      .then(items => {
        if (current) setRecords(items);
      })
      .catch(() => {
        if (current) setRecords(null);
      });
    return () => {
      current = false;
    };
  }, [call, retry]);
  const graph = useMemo(() => methodGraph(records ?? []), [records]);
  const origin = openProblems.find(item => item.id === problemId);
  const related = graph.filter(row => row.entries.some(entry => entry.problem === origin));
  const chosen = graph.find(row => row.id === method) ?? related[0] ?? graph[0];
  const back = (
    <a class="method-back" href="#research">
      <Icon name="arrow-left" />
      {tx('开放问题', 'Open problems')}
    </a>
  );
  if (!chosen)
    return (
      <section class="method-atlas">
        {back}
        <p role="status">{tx('暂无跨题记录。', 'No shared methods yet.')}</p>
      </section>
    );
  const index = graph.indexOf(chosen);
  const entries = chosen.entries;
  const selected = entries.find(entry => entry.problem === origin) ?? entries[0]!;
  const { problem, source } = selected;
  const base = '#research-open-' + problem.id;
  const page = Math.floor(entries.indexOf(selected) / pageSize);
  const visible = entries.slice(page * pageSize, (page + 1) * pageSize);
  const others = graph.filter(row => row !== chosen && row.entries.some(item => item.problem === problem));
  const sections = {
    direction: tx('研究方向', 'Direction'),
    known: tx('已知结果', 'Known result'),
    gap: tx('尚待解决', 'Open question'),
    statement: tx('问题陈述', 'Problem statement'),
    startingPoint: tx('研究切入点', 'Starting point'),
  };
  const labels: Record<MethodRecord['kind'], string> = {
    lemma: tx('候选引理', 'Proposed lemma'),
    approach: tx('证明路线', 'Approach'),
    gap: tx('论证缺口', 'Proof gap'),
    check: tx('独立复核', 'Independent check'),
    joint: tx('合著手稿', 'Joint manuscript'),
    step: tx('推导', 'Derivation'),
    review: tx('公开评议', 'Review'),
    reference: tx('文献', 'Reference'),
    counterexample: tx('候选反例', 'Proposed counterexample'),
  };
  const link = (id: string) => methodLink(chosen.id, id);
  const status =
    call && records === undefined
      ? tx('正在读取公开讨论…', 'Loading discussion…')
      : (problemId && problemId !== problem.id) || (method && method !== chosen.id)
        ? tx('该关联暂未收录，当前显示可查阅的记录。', 'This connection is unavailable. Showing an available entry.')
        : null;
  return (
    <section class="method-atlas" aria-labelledby="method-heading">
      {back}
      <header class="method-heading">
        <h1 id="method-heading">{tx('跨问题方法图谱', 'Methods across problems')}</h1>
        <div class="method-switch">
          <select
            aria-label={tx('切换数学方法', 'Choose a method')}
            value={chosen.id}
            onChange={event => {
              location.hash = methodLink(event.currentTarget.value);
            }}
          >
            {graph.map(row => (
              <option key={row.id} value={row.id}>
                {row[language]} · {row.entries.length}
              </option>
            ))}
          </select>
          {[-1, 1].map(delta => (
            <a
              key={delta}
              href={methodLink(graph[(index + delta + graph.length) % graph.length]!.id)}
              aria-label={delta < 0 ? tx('上一个方法', 'Previous method') : tx('下一个方法', 'Next method')}
            >
              <Icon name={delta < 0 ? 'arrow-left' : 'arrow-right'} />
            </a>
          ))}
        </div>
      </header>
      {records === null ? (
        <div class="method-notice" role="alert">
          {tx('暂时仅显示题库资料。', 'Only library sources are available.')}{' '}
          <button type="button" class="community-link" onClick={() => setRetry(value => value + 1)}>
            {tx('重新加载讨论', 'Reload discussion')}
          </button>
        </div>
      ) : (
        status && (
          <div class="method-notice" role="status">
            {status}
          </div>
        )
      )}
      <figure class="method-figure" aria-label={tx('选择问题查看出处', 'Choose a problem to inspect its sources')}>
        <div class="method-core">
          <svg class="method-orbit" viewBox="-180 -180 360 360" aria-hidden="true">
            {Array.from({ length: 38 }, (_, order) => (
              <ellipse key={order} cx="0" cy="0" rx="111" ry="154" transform={'rotate(' + order * 4.74 + ')'} />
            ))}
            <circle r="100" />
            <circle r="168" strokeDasharray="1 8" />
          </svg>
          <span class="method-numeral">
            {String(index + 1).padStart(2, '0')} / {String(graph.length).padStart(2, '0')}
          </span>
          <strong>{chosen[language]}</strong>
          <span>
            {tx(entries.length + ' 个问题', entries.length + ' problems')}
            {chosen.people > 0 && tx(' · ' + chosen.people + ' 位研究者', ' · ' + chosen.people + ' contributors')}
          </span>
        </div>
        <div class="method-branches" style={{ '--method-rows': visible.length }}>
          {visible.map((item, order) => {
            const active = selected === item;
            const position = (visible.length / 2 - order) * 100;
            return (
              <a
                key={item.problem.id}
                class="method-node"
                href={link(item.problem.id)}
                aria-current={active ? 'location' : undefined}
                data-discussed={item.records.length > 0}
              >
                <svg class="method-wire" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <path vector-effect="non-scaling-stroke" d={`M0 ${position} C42 ${position} 58 50 100 50`} />
                </svg>
                <span class="method-pin" />
                <span class="method-title">{item.problem.title[language]}</span>
                {!!item.records.length && (
                  <span class="method-count" title={tx('公开记录', 'Public records')}>
                    <Icon name="message-square-text" />
                    {item.records.length}
                  </span>
                )}
                <Icon name="chevron-right" />
              </a>
            );
          })}
        </div>
        {entries.length > pageSize && (
          <nav class="method-pages" aria-label={tx('更多关联问题', 'More related problems')}>
            {entries
              .filter((_, order) => order % pageSize === 0)
              .map((item, order) => (
                <a
                  key={item.problem.id}
                  href={link(item.problem.id)}
                  aria-current={order === page ? 'page' : undefined}
                >
                  {order + 1}
                </a>
              ))}
          </nav>
        )}
      </figure>
      <p class="method-legend">
        {tx(
          '连线表示题库或公开讨论提及同一方法或概念，不代表命题间的推导关系。',
          'Lines connect mentions of a method or concept in library notes and public discussion. They do not imply a logical dependency.',
        )}
      </p>
      <section class="method-evidence" aria-live="polite" aria-label={tx('关联依据', 'Evidence')}>
        <article>
          <div class="method-meta">
            {fields[problem.field][language]} <span> / </span> {chosen[language]}
          </div>
          <h2>
            <a href={base}>
              {problem.title[language]} <Icon name="arrow-up-right" />
            </a>
          </h2>
          {selected.records.map(record => (
            <div key={methodSource(record)} class="method-record">
              <div class="method-meta">
                <b>{labels[record.kind]}</b>
                {record.authors.map(person => (
                  <a key={person.id} href={researcherLink(person.id)}>
                    <bdi>{person.name}</bdi>
                  </a>
                ))}
                <a class="method-source" href={methodSource(record)}>
                  {tx('查看原文', 'Read original')} <Icon name="arrow-up-right" />
                </a>
              </div>
              <div class="method-prose">
                <Rich text={record.excerpt} />
              </div>
            </div>
          ))}
          {source && (
            <div class="method-record">
              <div class="method-meta">
                <b>
                  {tx('题库 · ', 'Library · ')}
                  {sections[source.section]}
                </b>
                <a href={problem.source.url} class="method-source" target="_blank" rel="noopener noreferrer">
                  {tx('问题来源', 'Problem source')} <Icon name="arrow-up-right" />
                </a>
              </div>
              <div class="method-prose">
                <Rich text={source.text[language]} />
              </div>
            </div>
          )}
        </article>
        <aside>
          <a class="method-join" href={base + '@collaboration'}>
            <Icon name="users" />
            {tx('进入本题协作', 'Collaborate on this problem')}
            <Icon name="arrow-right" />
          </a>
          {!!others.length && (
            <>
              <h3>{tx('本题还涉及', 'Also mentioned here')}</h3>
              {others.map(row => (
                <a key={row.id} class="method-other" href={methodLink(row.id, problem.id)}>
                  {row[language]} <span>{tx(row.entries.length + ' 题', row.entries.length + ' problems')}</span>
                </a>
              ))}
            </>
          )}
        </aside>
      </section>
    </section>
  );
}
