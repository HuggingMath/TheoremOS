import { useMemo, useState } from 'preact/hooks';
import type { ResearchQuestion } from '../communityTypes';
import { comparisonHash, forLemma, questionTrail, type Timeline, type TrailEvent } from './questionTrail';
import { TrailComparison } from './TrailComparison';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = { question: ResearchQuestion; language: 'zh' | 'en'; base: string; timeline: Timeline };

export function QuestionTimeline({ question, language, base, timeline }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [author, setAuthor] = useState('');
  const [number, setNumber] = useState(0);
  const [limit, setLimit] = useState(12);
  const [oldest, setOldest] = useState(false);
  const events = useMemo(() => questionTrail(question), [question]);
  const lemmas = question.board?.lemmas ?? [];
  const signatures = question.manuscript?.signatures ?? question.paper?.signatures ?? [];
  const scoped = events.filter(event => forLemma(event, number));
  const people = [...new Map(scoped.map(event => [event.author.id, event.author])).values()];
  const rows = new Map(people.map((person, index) => [person.id, index]));
  const filtered = scoped.filter(event => !author || author === event.author.id);
  if (!oldest) filtered.reverse();
  const day = new Intl.DateTimeFormat(language, { dateStyle: 'medium' });
  const clock = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit', hour12: false });
  const labels = {
    question: tx('提出问题', 'Opened the question'),
    approach: tx('提出思路', 'Suggested an approach'),
    lemma: tx('提出候选引理', 'Proposed a lemma'),
    gap: tx('指出缺口', 'Identified a gap'),
    counterexample: tx('提出候选反例', 'Suggested a counterexample'),
    reference: tx('补充文献', 'Added a reference'),
    proof: tx('提交证明', 'Submitted a proof'),
    confirmed: tx('复核通过', 'Confirmed the proof'),
    superseded: tx('曾通过复核，现已失效', 'Prior confirmation superseded'),
    changes: tx('要求修订', 'Requested changes'),
    edition: tx('修订联合手稿', 'Edited the manuscript'),
    section: tx('修订论文', 'Edited the paper'),
    objection: tx('发起评议', 'Opened a discussion'),
    answer: tx('回应评议', 'Answered a review'),
    followup: tx('继续追问', 'Followed up'),
    consult: tx('请求独立复核', 'Requested independent review'),
    support: tx('独立复核 · 支持回应', 'Independent review · supported'),
    dispute: tx('独立复核 · 仍有缺口', 'Independent review · gap remains'),
    withdraw: tx('撤回复核请求', 'Withdrew review request'),
    resolve: tx('解决评议', 'Resolved a discussion'),
  };
  const title = (event: TrailEvent) => {
    if (event.kind === 'question') return question.title;
    if (event.section === 0) return tx('摘要', 'Abstract');
    if (event.section === -1) return tx('结论与未决问题', 'Conclusions and open questions');
    if (event.section) return 'L' + event.section + ' · ' + lemmas[event.section - 1]?.title;
    if (event.kind === 'edition') return tx('联合手稿', 'Joint manuscript');
    return event.body;
  };
  const laneHeight = 38;
  const points = scoped.map((event, index) => ({
    left: scoped.length === 1 ? 50 : (100 * index) / (scoped.length - 1),
    top: (rows.get(event.author.id)! + 0.5) * laneHeight,
    event,
  }));
  const selected = lemmas.find(lemma => lemma.number === number);
  const chooseAuthor = (id: string) => {
    setAuthor(author === id ? '' : id);
    setLimit(12);
  };
  return (
    <section class="question-trail" aria-label={tx('协作历程', 'Collaboration timeline')}>
      <div class="trail-toolbar">
        <strong>{tx('协作接力', 'Contributors')}</strong>
        {!!lemmas.length && (
          <select
            aria-label={tx('按引理筛选', 'Filter by lemma')}
            value={number}
            onChange={event => {
              setNumber(Number(event.currentTarget.value));
              setAuthor('');
              setLimit(12);
            }}
          >
            <option value="0">{tx('全部引理与讨论', 'All lemmas and discussions')}</option>
            {lemmas.map(lemma => (
              <option key={lemma.number} value={lemma.number}>
                L{lemma.number} · {lemma.title}
              </option>
            ))}
          </select>
        )}
      </div>
      {selected && (
        <p class="trail-origin">
          {tx('提出者', 'Proposed by')} <bdi>{selected.proposer.name}</bdi> ·{' '}
          <a href={base + '@lemma-' + number}>{selected.title} ↗</a>
        </p>
      )}
      {!!people.length && (
        <div class="trail-chart">
          <div class="trail-names">
            {people.map(person => (
              <button
                key={person.id}
                type="button"
                style={{ height: laneHeight }}
                aria-pressed={author === person.id}
                onClick={() => chooseAuthor(person.id)}
              >
                <bdi>{person.name}</bdi>
              </button>
            ))}
          </div>
          <div class="trail-flow" aria-hidden="true">
            {people.map((person, index) => (
              <span key={person.id} style={{ top: (index + 0.5) * laneHeight }} />
            ))}
            <svg viewBox={'0 0 100 ' + laneHeight * people.length} preserveAspectRatio="none">
              <polyline
                points={points.map(point => point.left + ',' + point.top).join(' ')}
                fill="none"
                stroke="currentColor"
                stroke-width="1.6"
                vector-effect="non-scaling-stroke"
              />
            </svg>
            {points.map(({ left, top, event }) => (
              <i
                key={event.key}
                style={{ left: left + '%', top }}
                data-dim={!!author && author !== event.author.id}
                title={event.author.name + ' · ' + labels[event.kind]}
              />
            ))}
          </div>
          <small>{tx('点击姓名筛选', 'Filter by name')}</small>
          <small>{tx('按发生顺序', 'Event order')} →</small>
        </div>
      )}
      {!!signatures.length && !number && (
        <details class="trail-credits">
          <summary>
            {tx('当前署名与贡献', 'Current signatures and contributions')} · {signatures.length}
          </summary>
          {signatures.map(signature => (
            <p key={signature.author.id}>
              <bdi>{signature.author.name}</bdi> · {signature.contribution}
            </p>
          ))}
        </details>
      )}
      <div class="trail-order">
        <span aria-live="polite">{tx(filtered.length + ' 条记录', filtered.length + ' events')}</span>
        {author && (
          <button type="button" onClick={() => chooseAuthor('')}>
            {tx('全部成员', 'All contributors')}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setOldest(!oldest);
            setLimit(12);
          }}
        >
          <Icon name="clock-3" />
          {oldest ? tx('最早在前', 'Oldest first') : tx('最新在前', 'Newest first')}
        </button>
      </div>
      {!filtered.length && (
        <p>
          {tx(
            '暂无带时间的记录，可打开引理查看当前分工。',
            'No dated events yet. Open the lemma to see its assignments.',
          )}
        </p>
      )}
      <ol>
        {filtered.slice(0, limit).map((event, index) => {
          const date = new Date(event.createdAt);
          const heading = day.format(date);
          const source = event.sources?.map(item => 'L' + item.number + ' v' + item.version).join(' · ');
          const first = index === 0 || day.format(new Date(filtered[index - 1]!.createdAt)) !== heading;
          return (
            <li key={event.key} data-kind={event.kind}>
              {first && <h4>{heading}</h4>}
              <div class="trail-line">
                <time dateTime={event.createdAt}>{clock.format(date)}</time>
                <div class="trail-entry">
                  <details>
                    <summary>
                      <span>
                        <bdi>{event.author.name}</bdi>{' '}
                        {event.kind === 'proof' && event.version! > 1
                          ? tx('修订证明', 'Revised the proof')
                          : labels[event.kind]}
                        {event.version ? ' · v' + event.version : ''}
                      </span>
                      <Icon name="chevron-down" />
                      <strong>{title(event)}</strong>
                      {source && (
                        <small>
                          {tx('引用', 'Cites')} {source}
                        </small>
                      )}
                    </summary>
                    {event.quote && (
                      <blockquote>
                        <Rich text={event.quote} />
                      </blockquote>
                    )}
                    <div class="research-prose">
                      <Rich text={event.body} />
                    </div>
                  </details>
                  {event.kind === 'proof' && event.section && event.version && event.version > 1 && (
                    <a
                      class="trail-diff-link"
                      aria-haspopup="dialog"
                      href={comparisonHash(base, {
                        section: event.section,
                        from: event.version - 1,
                        to: event.version,
                      })}
                    >
                      <Icon name="git-compare" /> {tx('对照', 'Compare')} v{event.version - 1} → v{event.version}
                    </a>
                  )}
                </div>
                {event.target && (
                  <a
                    href={base + '@' + event.target}
                    aria-label={tx('打开来源：', 'Open source: ') + labels[event.kind] + ' · ' + event.author.name}
                  >
                    <Icon name="arrow-up-right" />
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {filtered.length > limit && (
        <button type="button" class="community-link" onClick={() => setLimit(limit + 12)}>
          {tx('显示更多', 'Show more')}
        </button>
      )}
      {timeline !== true && <TrailComparison {...{ question, language, base }} range={timeline} />}
    </section>
  );
}
