import { useState } from 'preact/hooks';
import { loginHref } from '../shared';
import { ClutterPackingCheck } from './ClutterPackingCheck';
import type { LiteraturePaper } from './goldbachSources';
import { fields, openProblems, parentProblem, relationKinds, type OpenProblem } from './openProblems';
import { researchTopics, topicsFor } from './researchTopics';
import { graphProblems } from './researchGraph';
import { ResearchMap } from './ResearchMap';
import { PublicProofRoom, type ProofCall } from './PublicProofRoom';
import { MapJump, ResearchDesk } from './ResearchDesk';
import type { PaperActivity } from './paperDiscussions';
import type { ReviewRoute } from './proofReviews';
import { paperLink, paperStatus, resultKinds, type Milestone } from './researchTimeline';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  language: 'zh' | 'en';
  problemId?: string;
  topicId?: string;
  graphId?: string;
  refute: boolean;
  problem?: OpenProblem;
  citation?: Milestone;
  signed: boolean;
  proofStep?: string;
  gapId?: string;
  showGaps: boolean;
  reviews?: ReviewRoute;
  lemma?: string;
  paper?: LiteraturePaper;
  readingPaper?: LiteraturePaper;
  desk?: boolean;
  proofOwner?: string;
  call?: ProofCall;
  refresh: () => void;
};

const normalize = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const fieldNames = new Map(
  Object.entries(fields).flatMap(([key, label]) => Object.values(label).map(name => [normalize(name), key] as const)),
);
const pageSize = 10;
const index = openProblems.map(item => ({
  item,
  text: normalize(
    [
      item.id,
      item.source.title,
      ...item.references.map(ref => ref.title),
      ...(item.timeline ?? []).flatMap(entry => [
        entry.authors,
        entry.arxiv,
        entry.posted,
        entry.summary,
        resultKinds[entry.kind],
      ]),
      fields[item.field],
      ...topicsFor(item).map(topic => topic.title),
      item.title,
      item.statement,
      item.known,
      item.gap,
      item.direction,
      item.parent?.explanation ?? '',
      parentProblem(item)?.title ?? '',
      ...[item.source, ...item.references].map(ref => ref.url),
    ]
      .flatMap(value => (typeof value === 'string' ? [value] : [value.zh, value.en]))
      .join(' '),
  ),
}));

function LiteratureTimeline({
  language,
  problem,
  citation,
  signed,
}: Pick<Props, 'language' | 'problem' | 'citation' | 'signed'>) {
  if (!problem?.timeline?.length) return null;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const base = `#research-open-${problem.id}`;
  return (
    <section class="research-literature">
      <h3>{tx('文献进展', 'Research timeline')}</h3>
      <p class="lesson-meta">
        {tx('选录 · 按 arXiv 首次提交月份排列', 'Selected papers · Month of first submission to arXiv')}
      </p>
      <ol class="research-timeline">
        {problem.timeline.map(item => {
          const selected = citation === item;
          const href = `${base}@${item.arxiv}`;
          return (
            <li key={item.arxiv} aria-current={selected ? 'true' : undefined}>
              <div class="research-byline">
                <time dateTime={item.posted}>{item.posted}</time>
                <strong>{resultKinds[item.kind][language]}</strong>
                <span>{paperStatus[item.status][language]}</span>
              </div>
              <div class="research-prose">
                <Rich text={item.summary[language]} />
              </div>
              <div class="research-byline">
                <a href={paperLink(item)} target="_blank" rel="noopener noreferrer">
                  {item.authors} · arXiv:{item.arxiv}
                </a>
                {signed ? (
                  <a class="research-cite" href={selected ? base : href}>
                    <Icon name={selected ? 'x' : 'users'} />
                    {selected ? tx('取消引用', 'Remove citation') : tx('引用到组内讨论', 'Cite in group')}
                  </a>
                ) : (
                  <a href={loginHref(`/community.html?lang=${language}${href}`)}>
                    {tx('登录后引用', 'Sign in to cite')}
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ProblemRelations({ problem, language }: { problem: OpenProblem; language: Props['language'] }) {
  const parent = parentProblem(problem);
  const branches = openProblems.filter(item => item.parent?.id === problem.id);
  if (!parent && !branches.length) return null;
  return (
    <section class="research-relations">
      {parent && problem.parent && (
        <>
          <h3>{language === 'zh' ? '主问题' : 'Parent problem'}</h3>
          <a href={`#research-open-${parent.id}`}>
            <Icon name="arrow-left" />
            {parent.title[language]}
          </a>
          <div class="research-prose">
            <Rich text={problem.parent.explanation[language]} />
          </div>
        </>
      )}
      {branches.length > 0 && <h3>{language === 'zh' ? '相关研究问题' : 'Related research questions'}</h3>}
      {branches.map(
        branch =>
          branch.parent && (
            <div key={branch.id}>
              <a href={`#research-open-${branch.id}`}>
                <span>{relationKinds[branch.parent.kind][language]}</span>
                {branch.title[language]}
                <Icon name="arrow-right" />
              </a>
              <div class="research-prose">
                <Rich text={branch.parent.explanation[language]} />
              </div>
            </div>
          ),
      )}
    </section>
  );
}

function ProblemRow({ item, language }: { item: OpenProblem; language: Props['language'] }) {
  return (
    <a class="research-row" href={`#research-open-${item.id}`} aria-label={item.title[language]}>
      <div class="research-byline">
        <span>
          {fields[item.field][language]}
          {item.parent && ` · ${relationKinds[item.parent.kind][language]}`}
          {!!item.timeline?.length && ` · ${language === 'zh' ? '文献进展' : 'Timeline'} ${item.timeline.length}`}
        </span>
        <span>{item.source.title.split(' · ')[0]}</span>
      </div>
      <h3>
        {item.title[language]} <Icon name="chevron-right" />
      </h3>
      <div class="research-summary">
        <Rich inline text={item.gap[language]} />
      </div>
    </a>
  );
}

function TopicLinks({ language, problem }: Pick<Props, 'language' | 'problem'>) {
  const topics = problem ? topicsFor(problem) : researchTopics;
  const mapped = !problem || graphProblems.includes(problem);
  if (!topics.length && !mapped) return null;
  const label = language === 'zh' ? '研究专题' : 'Collections';
  return (
    <nav class="research-topics" aria-label={label}>
      {mapped && (
        <a class="map-link" href={problem ? `#research-map-${problem.id}` : '#research-map'}>
          <Icon name="git-branch" /> {language === 'zh' ? '问题依赖图谱' : 'Implication map'}
        </a>
      )}
      {topics.length > 0 && <strong>{label}</strong>}
      {topics.map(topic => (
        <a key={topic.id} href={`#research-topic-${topic.id}`}>
          {topic.title[language]} <Icon name="arrow-right" />
        </a>
      ))}
    </nav>
  );
}

export function OpenResearchProblems({
  language,
  problemId,
  problem,
  topicId,
  graphId,
  refute,
  signed,
  citation,
  proofStep,
  gapId,
  showGaps,
  reviews,
  lemma,
  paper,
  readingPaper,
  desk,
  proofOwner,
  call,
  refresh,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [field, setField] = useState('');
  const [relation, setRelation] = useState('');
  const [withTimeline, setWithTimeline] = useState(false);
  const [activity, setActivity] = useState<PaperActivity>();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const topic = researchTopics.find(item => item.id === topicId);
  const path = graphId
    ? `-map-${graphId}${refute ? '@contra' : ''}`
    : problem
      ? `-open-${problem.id}${citation ? `@${citation.arxiv}` : ''}`
      : topic
        ? `-topic-${topic.id}`
        : '';
  const groups = signed ? (
    <button
      class="community-link research-jump"
      onClick={() => document.querySelector<HTMLElement>('.research-home .study-groups')?.focus()}
    >
      <Icon name="users" /> {tx('我的研究组', 'My research groups')}
    </button>
  ) : (
    <a href={loginHref(`/community.html?lang=${language}#research${path}`)}>
      <Icon name="users" /> {tx('登录进入研究组', 'Sign in to research groups')}
    </a>
  );
  const back = (
    <div class="lesson-bar">
      <a href="#research">
        <Icon name="arrow-left" />
        {tx('开放问题', 'Open problems')}
      </a>
      {groups}
    </div>
  );
  if (graphId)
    return (
      <article class="research-paper">
        {back}
        <ResearchMap language={language} problemId={graphId} refute={refute} />
      </article>
    );
  if (topicId) {
    const sources = new Map(
      topic?.sections.flatMap(section => section.problems.map(({ source }) => [source.url, source.title] as const)),
    );
    return (
      <article class="research-topic research-catalog">
        {back}
        {topic ? (
          <>
            <h2>{topic.title[language]}</h2>
            <div class="research-prose">
              <Rich text={topic.introduction[language]} />
            </div>
            {topic.sections.map(section => (
              <section key={section.title.en}>
                <h3>{section.title[language]}</h3>
                {section.problems.map(item => (
                  <ProblemRow key={item.id} item={item} language={language} />
                ))}
              </section>
            ))}
            {topic.id === 'clutter-packing' && <ClutterPackingCheck language={language} />}
            {topic.notes?.map(note => (
              <aside key={note.source.url} class="research-prose" aria-label={tx('文献核验说明', 'Literature note')}>
                <Rich text={note.text[language]} />
                <a href={note.source.url} target="_blank" rel="noopener noreferrer">
                  {note.source.title}
                </a>
              </aside>
            ))}
            <section class="topic-sources">
              <h3>{tx('专题选读', 'Selected reading')}</h3>
              <ul>
                {[...sources].map(([url, title]) => (
                  <li key={url}>
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      {title}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          <p class="community-empty" role="status">
            {tx('目录中未找到该专题。', 'Collection not found.')}
          </p>
        )}
      </article>
    );
  }
  if (problemId) {
    const showcase = desk && call && problem?.mapGoal;
    const focusedProof = problem && desk && call && (gapId || reviews);
    const overview =
      !!desk && !!call && !showGaps && !reviews && !proofStep && !lemma && !paper && !readingPaper && !citation;
    const context = problem && (
      <section class="proof-context">
        <h3>{tx('已知结果', 'Known results')}</h3>
        <div class="research-prose">
          <Rich text={problem.known[language]} />
        </div>
        <h3>{tx('未解部分', 'What remains open')}</h3>
        <div class="research-prose">
          <Rich text={problem.gap[language]} />
        </div>
      </section>
    );
    return (
      <article class={showcase ? 'research-paper research-detail research-stage' : 'research-paper research-detail'}>
        {!focusedProof && back}
        {problem ? (
          <>
            {!focusedProof && (
              <>
                <div class="problem-heading">
                  {desk ? <h1>{problem.title[language]}</h1> : <h2>{problem.title[language]}</h2>}
                  <div class="research-byline">
                    <span>{fields[problem.field][language]}</span>
                    {problem.parent && <span>{relationKinds[problem.parent.kind][language]}</span>}
                    <span>
                      {tx('开放 · 来源核对于', 'Open · Source checked')}{' '}
                      <time dateTime={problem.checked}>{problem.checked}</time>
                    </span>
                  </div>
                </div>
                <TopicLinks language={language} problem={problem} />
                {desk && call && !showcase && <MapJump language={language} />}
                <div class="problem-abstract">
                  <div class="research-prose">
                    <Rich text={problem.statement[language]} />
                  </div>
                  {overview ? null : showcase ? (
                    <details class="problem-background">
                      <summary>{tx('已知结果与未解部分', 'Known results and open gap')}</summary>
                      {context}
                    </details>
                  ) : (
                    context
                  )}
                </div>
              </>
            )}
            {desk && call && (
              <ResearchDesk
                key={`${proofOwner}:${signed}:${problem.id}`}
                problem={problem}
                language={language}
                signed={signed}
                proofOwner={proofOwner}
                call={call}
                refresh={refresh}
                lemma={lemma}
                paper={paper}
                readingPaper={readingPaper}
                activity={activity?.problemId === problem.id ? activity : undefined}
                overview={overview}
                hidden={showGaps || !!reviews}
              />
            )}
            {call && (
              <PublicProofRoom
                key={`discussion:${proofOwner}:${signed}:${problem.id}:${lemma ?? ''}:${paper?.id ?? ''}`}
                problem={problem}
                onPaperActivity={desk ? setActivity : undefined}
                proofOwner={proofOwner}
                paper={paper}
                language={language}
                signed={signed}
                call={call}
                refresh={refresh}
                stepId={proofStep}
                gapId={desk ? gapId : undefined}
                reviews={desk ? reviews : undefined}
                showGaps={!!desk && showGaps}
                lemma={desk ? lemma : undefined}
                citation={citation}
              />
            )}
            {!focusedProof && (
              <>
                <LiteratureTimeline problem={problem} language={language} signed={signed} citation={citation} />
                <ProblemRelations problem={problem} language={language} />
                {!call && (
                  <>
                    <h3>{tx('研究切入点', 'A possible direction')}</h3>
                    <div class="research-prose">
                      <Rich text={problem.direction[language]} />
                    </div>
                  </>
                )}
                <h3>{tx('问题出处与参考资料', 'Problem source and references')}</h3>
                <ul>
                  {[problem.source, ...problem.references].map(source => (
                    <li key={source.url}>
                      <a href={source.url} target="_blank" rel="noopener noreferrer">
                        {source.title}
                      </a>
                    </li>
                  ))}
                </ul>
                <p class="lesson-meta">
                  {tx(
                    '开放状态以所列来源的核对日期为准。形式化陈述不等于已验证的证明。',
                    'Status reflects the sources on the date shown. A formal statement is not a verified proof.',
                  )}
                </p>
              </>
            )}
          </>
        ) : (
          <p class="community-empty" role="status">
            {tx('目录中未找到该问题。', 'Problem not found in this collection.')}
          </p>
        )}
      </article>
    );
  }
  const terms = normalize(query.trim()).split(/\s+/u);
  const namedField = fieldNames.get(terms.join(' '));
  const matches = index.filter(
    ({ item, text }) =>
      (!field || field === item.field) &&
      (!namedField || namedField === item.field) &&
      (!relation || relation === item.parent?.kind) &&
      (!withTimeline || item.timeline?.length) &&
      terms.every(term =>
        /^#\d+$/u.test(term) || (terms.length === 1 && /^\d{1,3}$/u.test(term))
          ? item.id === `erdos-${term.replace(/^#/u, '')}`
          : text.includes(term),
      ),
  );
  const pages = Math.ceil(matches.length / pageSize);
  const turnPage = (next: number) => {
    setPage(next);
    document.querySelector<HTMLElement>('.research-catalog h2')?.focus();
  };
  return (
    <section class="research-catalog">
      <div class="lesson-bar">
        <h2 tabIndex={-1}>
          {tx('开放问题', 'Open problems')} <span aria-live="polite">{matches.length}</span>
        </h2>
        {call && (
          <a class="inbox-entry" href="#research-inbox">
            <Icon name="git-branch" /> {tx('我的研究动态', 'My research updates')}
          </a>
        )}
        {groups}
      </div>
      {call && !query && !field && !relation && !withTimeline && !page && (
        <a class="proof-feature" href="#research-open-goldbach">
          <Icon name="git-branch" />
          <span>{desk ? tx('共证研究台', 'Research desk') : tx('多人共证', 'Collaborative proof')}</span>
          <strong>{tx('强哥德巴赫猜想', 'The strong Goldbach conjecture')}</strong>
          <Icon name="arrow-right" />
        </a>
      )}
      <TopicLinks language={language} />
      <div class="research-filters">
        <label>
          <Icon name="search" />
          <input
            type="search"
            value={query}
            onInput={event => {
              setQuery(event.currentTarget.value);
              setPage(0);
            }}
            aria-label={tx('搜索开放问题', 'Search open problems')}
            placeholder={tx('问题、作者或文献编号', 'Problem, author or paper ID')}
          />
        </label>
        <select
          aria-label={tx('研究领域', 'Research area')}
          value={field}
          onChange={event => {
            setField(event.currentTarget.value);
            setPage(0);
          }}
        >
          <option value="">{tx('全部领域', 'All areas')}</option>
          {Object.entries(fields).map(([key, label]) => (
            <option key={key} value={key}>
              {label[language]}
            </option>
          ))}
        </select>
        <select
          aria-label={tx('问题关系', 'Problem relation')}
          value={relation}
          onChange={event => {
            setRelation(event.currentTarget.value);
            setPage(0);
          }}
        >
          <option value="">{tx('全部关系', 'All relations')}</option>
          {Object.entries(relationKinds).map(([key, label]) => (
            <option key={key} value={key}>
              {label[language]}
            </option>
          ))}
        </select>
      </div>
      <label class="research-timeline-filter">
        <input
          type="checkbox"
          checked={withTimeline}
          onChange={event => {
            setWithTimeline(event.currentTarget.checked);
            setPage(0);
          }}
        />
        {tx('有文献进展', 'With research timeline')}
      </label>
      {matches.slice(page * pageSize, (page + 1) * pageSize).map(({ item }) => (
        <ProblemRow key={item.id} item={item} language={language} />
      ))}
      {pages > 1 && (
        <nav class="community-pager" aria-label={tx('开放问题分页', 'Open problem pages')}>
          <button
            disabled={page === 0}
            onClick={() => turnPage(page - 1)}
            aria-label={tx('上一页', 'Previous page')}
            title={tx('上一页', 'Previous page')}
          >
            <Icon name="arrow-left" />
          </button>
          <span aria-live="polite">
            {page + 1} / {pages}
          </span>
          <button
            disabled={page + 1 === pages}
            onClick={() => turnPage(page + 1)}
            aria-label={tx('下一页', 'Next page')}
            title={tx('下一页', 'Next page')}
          >
            <Icon name="arrow-right" />
          </button>
        </nav>
      )}
      {!matches.length && (
        <p class="community-empty" role="status">
          {tx('没有符合条件的问题。', 'No matching problems. ')}
          <button
            class="community-link"
            onClick={() => {
              setField('');
              setRelation('');
              setWithTimeline(false);
              setQuery('');
              setPage(0);
            }}
          >
            {tx('清除筛选', 'Clear filters')}
          </button>
        </p>
      )}
    </section>
  );
}
