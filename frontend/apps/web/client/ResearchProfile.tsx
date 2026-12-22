import { useEffect, useState } from 'preact/hooks';
import type { PublicResearcher, ResearchRecord } from '../communityTypes';
import { fields, openProblems } from './openProblems';
import { reviewLink } from './proofReviews';
import { Rich } from './richText';
import { Icon } from './ui/Icon';
import { CollaborationNetwork } from './CollaborationNetwork';
import { PathLibrary } from './CollaborationPath';
import { publicConnections } from './collaborationLinks';

export const researcherLink = (id: string) => '#research-person-' + id;
const catalog = new Map(openProblems.map(problem => [problem.id, problem]));
type ResearchField = keyof typeof fields;
type Props = { id: string; language: 'zh' | 'en'; call: <Result>(path: string) => Promise<Result> };
type Kind = 'all' | 'lemma' | 'joint' | 'review' | 'other';
const pageSize = 8;

function contributions(profile: PublicResearcher) {
  const topics = new Map<ResearchField, number>();
  const problems = new Set<string>();
  const peers = new Map<string, { id: string; name: string; count: number; joint: number; problems: Set<string> }>();
  const entries = profile.records.flatMap(record => {
    const problem = catalog.get(record.problemId);
    if (!problem) return [];
    topics.set(problem.field, (topics.get(problem.field) ?? 0) + 1);
    problems.add(problem.id);
    const ids = new Set<string>();
    for (const peer of record.colleagues) {
      if (ids.has(peer.id)) continue;
      ids.add(peer.id);
      const person = peers.get(peer.id) ?? {
        id: peer.id,
        name: peer.name,
        count: 0,
        joint: 0,
        problems: new Set<string>(),
      };
      person.count++;
      if (peer.role === 'coauthor') person.joint++;
      person.problems.add(problem.id);
      peers.set(peer.id, person);
    }
    const base = '#research-open-' + problem.id;
    const category: Kind =
      record.kind === 'joint' || record.kind === 'lemma'
        ? record.kind
        : record.kind === 'check' || record.kind === 'review'
          ? 'review'
          : 'other';
    const href =
      record.kind === 'review'
        ? reviewLink(base, 'all', record.stepId, profile.id)
        : record.kind === 'gap'
          ? base + '@gap-' + record.stepId
          : base + '@collaboration-' + record.stepId;
    return [{ record, problem, category, href }];
  });
  return {
    name: profile.name,
    entries,
    problemCount: problems.size,
    topics: [...topics].sort((left, right) => right[1] - left[1]),
    peers: [...peers.values()].sort(
      (left, right) =>
        right.joint - left.joint ||
        right.problems.size - left.problems.size ||
        right.count - left.count ||
        left.name.localeCompare(right.name),
    ),
  };
}

export function ResearchProfile({ id, language, call }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [data, setData] = useState<ReturnType<typeof contributions>>();
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [field, setField] = useState<ResearchField>();
  const [partner, setPartner] = useState('');
  const [kind, setKind] = useState<Kind>('all');
  const [limit, setLimit] = useState(pageSize);
  const [showPeers, setShowPeers] = useState(false);
  useEffect(() => {
    let current = true;
    setFailed(false);
    call<PublicResearcher>('/api/community/members/' + id + '/research')
      .then(profile => {
        if (current) setData(contributions(profile));
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [id, call, retry]);
  const back = (
    <a class="folio-back" href="#research">
      <Icon name="arrow-left" />
      {tx('开放研究', 'Open research')}
    </a>
  );
  if (!data)
    return (
      <section class="research-folio">
        {back}
        {failed ? (
          <div role="alert" class="folio-empty">
            {tx('暂时无法读取这位研究者的公开记录。', 'Could not load this researcher’s public record.')}{' '}
            <button type="button" class="community-link" onClick={() => setRetry(value => value + 1)}>
              {tx('重试', 'Retry')}
            </button>
          </div>
        ) : (
          <p role="status">{tx('正在读取公开记录…', 'Loading public contributions…')}</p>
        )}
      </section>
    );
  const { entries, topics, peers, problemCount, name } = data;
  const labels: Record<ResearchRecord['kind'], string> = {
    approach: tx('证明路线', 'Approach'),
    lemma: tx('候选引理', 'Proposed lemma'),
    joint: tx('合著手稿', 'Joint manuscript'),
    review: tx('公开评议', 'Public review'),
    check: tx('独立复核', 'Independent check'),
    step: tx('推导', 'Derivation'),
    gap: tx('论证缺口', 'Proof gap'),
    counterexample: tx('候选反例', 'Proposed counterexample'),
    reference: tx('文献', 'Reference'),
  };
  const categories: [Kind, string][] = [
    ['all', tx('全部', 'All')],
    ['lemma', tx('引理', 'Lemmas')],
    ['joint', tx('合著', 'Joint')],
    ['review', tx('复核与评议', 'Reviews')],
    ['other', tx('其他贡献', 'Other')],
  ];
  const selected = peers.find(person => person.id === partner);
  const links = publicConnections(
    { id, name },
    entries
      .filter(({ problem }) => !field || problem.field === field)
      .map(({ record, problem, href }) => ({
        record,
        href,
        source: fields[problem.field][language],
        title: problem.title[language],
      })),
  );
  const scoped = entries.filter(
    ({ record, problem }) =>
      (!field || problem.field === field) && (!partner || record.colleagues.some(peer => peer.id === partner)),
  );
  const filtered = scoped.filter(item => kind === 'all' || item.category === kind);
  const reset = () => {
    setField(undefined);
    setPartner('');
    setKind('all');
    setLimit(pageSize);
  };
  return (
    <section class="research-folio" aria-labelledby="folio-name">
      {back}
      <header class="folio-banner">
        <svg aria-hidden="true" class="folio-lines" viewBox="0 0 520 240" preserveAspectRatio="none">
          {Array.from({ length: 30 }, (_, index) => (
            <path
              key={index}
              d={`M0 ${216 + index * 3} C185 ${218 - index * 9} 230 ${26 + index * 11} 520 ${-74 + index * 4}`}
            />
          ))}
        </svg>
        <div class="folio-id">
          <div class="folio-caption">
            <Icon name="user-round" />
            {tx('研究者主页', 'Researcher profile')}
          </div>
          <h1 id="folio-name">
            <bdi>{name}</bdi>
          </h1>
          <p>
            {tx(
              '参与 ' + problemCount + ' 个研究问题 · ' + entries.length + ' 条公开贡献',
              problemCount + ' research problems · ' + entries.length + ' public contributions',
            )}
          </p>
          {!!peers.length && (
            <button
              class="folio-peek"
              type="button"
              onClick={() =>
                document.querySelector('.research-network, .folio-peers')?.scrollIntoView({ block: 'start' })
              }
            >
              <Icon name="network" />
              {tx('合著与评议 · ' + peers.length + ' 人', 'Research connections · ' + peers.length)}
              <Icon name="chevron-right" />
            </button>
          )}
        </div>
        {!!topics.length && (
          <div class="folio-fields">
            <div class="folio-caption">{tx('研究方向 · 按公开贡献统计', 'Fields · public contributions')}</div>
            <div class="folio-chart">
              {topics.map(([topic, count]) => (
                <button
                  type="button"
                  key={topic}
                  aria-pressed={field === topic}
                  onClick={() => {
                    reset();
                    if (field !== topic) setField(topic);
                  }}
                >
                  <span>{fields[topic][language]}</span>
                  <span class="folio-track">
                    <span style={{ width: (100 * count) / topics[0]![1] + '%' }} />
                  </span>
                  <b>{count}</b>
                </button>
              ))}
            </div>
          </div>
        )}
      </header>
      <PathLibrary call={call}>
        <CollaborationNetwork
          profileId={id}
          links={links}
          language={language}
          onFilter={person => {
            setPartner(person);
            setLimit(pageSize);
            setKind('all');
            requestAnimationFrame(() => document.querySelector('.folio-work')?.scrollIntoView({ block: 'start' }));
          }}
        />
      </PathLibrary>
      {!entries.length ? (
        <div class="folio-empty">
          <strong>{tx('暂无公开研究记录', 'No public research yet')}</strong>
          <p>
            {tx(
              '发布在开放问题下的推导、引理和评议会显示在这里。',
              'Public arguments, lemmas and reviews will appear here.',
            )}
          </p>
        </div>
      ) : (
        <div class="folio-layout">
          <section class="folio-work" aria-label={tx('公开贡献', 'Public contributions')}>
            <div class="folio-tabs" role="group" aria-label={tx('贡献类型', 'Type of contribution')}>
              {categories.map(([value, label]) => {
                const count = value === 'all' ? scoped.length : scoped.filter(item => item.category === value).length;
                return (
                  count > 0 && (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={kind === value}
                      onClick={() => {
                        setKind(value);
                        setLimit(pageSize);
                      }}
                    >
                      {label}
                      <span>{count}</span>
                    </button>
                  )
                );
              })}
            </div>
            {(field || selected) && (
              <div class="folio-scope">
                <span>
                  {[
                    field && fields[field][language],
                    selected && tx('与 ' + selected.name + ' 相关的记录', 'With ' + selected.name),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <button type="button" onClick={reset}>
                  {tx('清除筛选', 'Clear filters')}
                  <Icon name="x" />
                </button>
              </div>
            )}
            <div aria-live="polite">
              {filtered.slice(0, limit).map(({ problem, record, href }) => {
                const coauthor = record.colleagues.find(person => person.role === 'coauthor');
                const authors = record.colleagues.filter(person => person.role === 'reviewed');
                const reviewers = record.colleagues.filter(person => person.role === 'reviewer');
                const byline = (people: typeof authors) =>
                  people.map((person, index) => (
                    <span key={person.id}>
                      {index > 0 && tx('、', ', ')}
                      <a href={researcherLink(person.id)}>
                        <bdi>{person.name}</bdi>
                      </a>
                    </span>
                  ));
                return (
                  <article key={href} class="folio-entry">
                    <div class="folio-meta">
                      <strong>{labels[record.kind]}</strong>
                      <time dateTime={record.createdAt}>
                        {new Date(record.createdAt).toLocaleDateString(language, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </time>
                    </div>
                    <h2>
                      <a href={href}>
                        {problem.title[language]}
                        <Icon name="arrow-up-right" />
                      </a>
                    </h2>
                    {record.title && (
                      <div class="folio-title">
                        <Rich text={record.title} inline />
                      </div>
                    )}
                    <div class="folio-abstract">
                      <Rich text={record.excerpt} />
                    </div>
                    {coauthor && (
                      <div class="folio-credit">
                        {tx('合著者：', 'Co-author: ')}
                        <a href={researcherLink(coauthor.id)}>
                          <bdi>{coauthor.name}</bdi>
                        </a>
                        {' · '}
                        {tx('本人贡献：', 'Contribution: ')}
                        <Rich text={record.contribution ?? ''} inline />
                      </div>
                    )}
                    {!!authors.length && (
                      <div class="folio-credit">
                        {tx('原文作者：', 'Original authors: ')}
                        {byline(authors)}
                      </div>
                    )}
                    {!!reviewers.length && (
                      <div class="folio-credit">
                        {tx('参与评议：', 'Reviewed by ')}
                        {byline(reviewers)}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            {limit < filtered.length && (
              <button type="button" class="button" onClick={() => setLimit(limit + pageSize)}>
                {tx('查看更多记录', 'Show more')}
              </button>
            )}
          </section>
          <aside class="folio-peers">
            <h2>
              <Icon name="network" />
              {tx('合著与评议', 'Coauthors & reviewers')}
            </h2>
            {!peers.length && <p>{tx('暂无公开合著或评议往来。', 'No public coauthorship or review history yet.')}</p>}
            {peers.slice(0, showPeers ? peers.length : 5).map(person => (
              <div class="folio-peer" key={person.id}>
                <a href={researcherLink(person.id)}>
                  <bdi>{person.name}</bdi>
                  <Icon name="arrow-up-right" />
                </a>
                <button
                  type="button"
                  aria-pressed={partner === person.id}
                  aria-label={tx('筛选与 ' + person.name + ' 的记录', 'Filter records with ' + person.name)}
                  onClick={() => {
                    reset();
                    if (partner !== person.id) setPartner(person.id);
                    requestAnimationFrame(() =>
                      document.querySelector('.folio-work')?.scrollIntoView({ block: 'start' }),
                    );
                  }}
                >
                  {person.joint > 0 && (
                    <span>
                      {tx('合著 ', 'Joint ')}
                      {person.joint}
                    </span>
                  )}
                  {person.count > person.joint && (
                    <span>
                      {tx('评议 ', 'Review ')}
                      {person.count - person.joint}
                    </span>
                  )}
                  <Icon name="chevron-right" />
                </button>
              </div>
            ))}
            {peers.length > 5 && (
              <button type="button" class="community-link" onClick={() => setShowPeers(!showPeers)}>
                {showPeers
                  ? tx('收起', 'Show less')
                  : tx('查看全部 ' + peers.length + ' 人', 'Show all ' + peers.length)}
              </button>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
