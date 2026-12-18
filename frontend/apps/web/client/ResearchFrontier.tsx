import { useState } from 'preact/hooks';
import type { ProofStep, ResearchLemma } from '../communityTypes';
import { isDistanceProblem } from './DistanceFigure';
import { openProblems, relationKinds, type OpenProblem } from './openProblems';
import { SourceTitle } from './ProblemPlate';
import { proofDependencies } from './proofGraph';
import { atlasLink } from './proofReviews';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = { problem: OpenProblem; language: 'zh' | 'en'; steps?: ProofStep[]; tasks: ResearchLemma[] };
type Topic = 'statement' | 'known' | 'gap' | 'direction' | 'sources';

function Emblem({ problem }: Pick<Props, 'problem'>) {
  if (isDistanceProblem(problem)) {
    return (
      <svg viewBox="0 0 124 102" fill="none" aria-hidden="true">
        {Array.from({ length: 81 }, (_, index) => {
          let left = 11;
          let top = 94;
          for (let place = 0; place < 4; place++) {
            const digit = Math.floor(index / 3 ** place) % 3;
            const size = 6.375 * 2 ** place;
            if (digit === 1) left += size;
            if (digit === 2) {
              left += size / 2;
              top -= (Math.sqrt(3) * size) / 2;
            }
          }
          return <path key={index} d={'M' + left + ' ' + top + 'l3.18 -5.52 3.18 5.52Z'} fill="#9fe7d8" />;
        })}
        <circle cx="42" cy="62" r="36" stroke="#ffcf87" strokeWidth="1.6" />
        <path d="M42 62h36" stroke="#ffcf87" strokeWidth="1.6" />
        <circle cx="42" cy="62" r="3.5" fill="#ffcf87" />
        <circle cx="78" cy="62" r="3.5" fill="#ffcf87" />
      </svg>
    );
  }
  if (problem.mapGoal)
    return (
      <span class="frontier-formula">
        <Rich text={problem.mapGoal.formula} inline />
      </span>
    );
  return (
    <svg viewBox="0 0 124 102" fill="none" aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => (
        <ellipse
          key={index}
          cx="62"
          cy="51"
          rx="49"
          ry="19"
          transform={'rotate(' + index * 15 + ' 62 51)'}
          stroke={index % 4 === 0 ? '#ffcd85' : '#89dfd5'}
          strokeWidth="1.3"
        />
      ))}
    </svg>
  );
}

function FrontierPlot({
  problem,
  language,
  selected,
  choose,
}: Pick<Props, 'problem' | 'language'> & { selected: Topic; choose: (topic: Topic) => void }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const threshold = problem.id === 'falconer-plane' || problem.id === 'falconer-pinned';
  const goldbach = problem.id === 'goldbach';
  const topics = [
    {
      id: 'known',
      name: tx('已知结果', 'Known results'),
      icon: 'book-open',
      formula: threshold ? '$\\dim_H E > 5/4$' : goldbach ? '$N \\leq 4 \\cdot 10^{18}$' : undefined,
    },
    {
      id: 'gap',
      name: tx('未解之处', 'Open gap'),
      icon: 'circle-dashed',
      formula: threshold ? '$\\dim_H E \\downarrow 1$' : goldbach ? '$R(N) > 0$' : undefined,
    },
    { id: 'direction', name: tx('研究切入点', 'Approach'), icon: 'route', formula: undefined },
    { id: 'sources', name: tx('参考文献', 'References'), icon: 'file-search', formula: undefined },
  ] as const;
  return (
    <div class="frontier-plot" role="group" aria-label={tx('选择研究主题', 'Explore the problem')}>
      <div class="frontier-space">
        <svg class="frontier-lines" viewBox="0 0 640 320" preserveAspectRatio="none" aria-hidden="true" fill="none">
          {topics.map(({ id }, index) => {
            const flip =
              (index % 2 === 1 ? 'translate(640 0) scale(-1 1) ' : '') +
              (index > 1 ? 'translate(0 320) scale(1 -1)' : '');
            return (
              <g key={id} transform={flip} class={selected === id ? 'is-selected' : ''}>
                <path d="M104 67H172C244 67 221 160 320 160" />
                <circle cx="229" cy="108" r="3.8" />
              </g>
            );
          })}
        </svg>
        <button
          type="button"
          class="frontier-center"
          aria-controls="frontier-note"
          aria-pressed={selected === 'statement'}
          onClick={() => choose('statement')}
        >
          <Emblem problem={problem} />
          <span>{tx('核心命题', 'Statement')}</span>
        </button>
        {topics.map(topic => (
          <button
            key={topic.id}
            type="button"
            class="frontier-point"
            data-point={topic.id}
            aria-pressed={selected === topic.id}
            aria-controls="frontier-note"
            onClick={() => choose(topic.id)}
          >
            <span>
              <Icon name={topic.icon} />
              {topic.name}
            </span>
            {topic.formula && (
              <span class="frontier-value">
                <Rich text={topic.formula} inline />
              </span>
            )}
          </button>
        ))}
      </div>
      {threshold && (
        <div class="frontier-bound">
          <div class="bound-heading">
            <span>{tx('所引定理的适用范围', 'Range of the cited theorem')}</span>
            <Rich text={'$s = \\dim_H E$'} inline />
          </div>
          <div class="bound-ruler" aria-hidden="true">
            <span>1</span>
            <span>5/4</span>
            <span>2</span>
          </div>
          <div class="bound-scale">
            <button
              type="button"
              aria-controls="frontier-note"
              onClick={() => choose('gap')}
              aria-label={tx('1 < s ≤ 5/4，所引定理未覆盖', '1 < s ≤ 5/4, outside the cited result')}
            >
              <span>{tx('未覆盖', 'Outside')}</span>
            </button>
            <button
              type="button"
              aria-controls="frontier-note"
              onClick={() => choose('known')}
              aria-label={tx('5/4 < s ≤ 2，所引定理已覆盖', '5/4 < s ≤ 2, covered by the cited result')}
            >
              <span>{tx('定理已覆盖', 'Covered by the theorem')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ResearchFrontier({ problem, language, steps, tasks }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [selected, choose] = useState<Topic>('known');
  const base = '#research-open-' + problem.id;
  const targets = (problem.startingPoints ?? []).flatMap(point => {
    const task = tasks.find(item => item.id === point.focus?.id);
    return task ? [{ task, point }] : [];
  });
  const labels = {
    statement: tx('核心命题', 'Statement'),
    known: tx('已知结果', 'Known results'),
    gap: tx('未解之处', 'Open gap'),
    direction: tx('研究切入点', 'Approach'),
    sources: tx('参考文献', 'References'),
  };
  const related = openProblems.filter(item => item.id === problem.parent?.id || item.parent?.id === problem.id);
  const papers = [problem.source, ...problem.references];
  const sourceLink = (source: OpenProblem['source']) => (
    <a class="frontier-cite" key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">
      <span>
        <SourceTitle title={source.title} />
      </span>
      <Icon name="arrow-up-right" />
    </a>
  );
  return (
    <>
      <section class="frontier" aria-label={tx('研究脉络', 'Research context')}>
        <FrontierPlot
          problem={problem}
          language={language}
          selected={selected}
          choose={topic => {
            choose(topic);
            if (window.matchMedia('(max-width: 800px)').matches)
              requestAnimationFrame(() =>
                document.getElementById('frontier-note')?.scrollIntoView({ block: 'nearest' }),
              );
          }}
        />
        <article class="frontier-note" id="frontier-note" aria-live="polite" aria-atomic="true">
          <h4>{labels[selected]}</h4>
          {selected === 'sources' ? (
            <div class="frontier-papers">{papers.slice(0, 3).map(sourceLink)}</div>
          ) : (
            <div class="research-prose" key={selected}>
              <Rich text={problem[selected][language]} />
            </div>
          )}
          {selected === 'known' && (
            <div class="frontier-origin">
              <strong>{tx('问题出处', 'Primary source')}</strong>
              {sourceLink(problem.source)}
            </div>
          )}
          {selected === 'gap' && (
            <div class="frontier-origin">
              <strong>{tx('已知结果', 'Known results')}</strong>
              <div class="research-prose">
                <Rich text={problem.known[language]} />
              </div>
            </div>
          )}
          {selected === 'direction' && targets.length > 0 && (
            <div class="frontier-targets">
              {targets.map(({ point, task }) => (
                <a key={task.id} href={base + '@lemma-' + task.id.toLowerCase()}>
                  <span>
                    <b>{task.id}</b> ·{' '}
                    {task.status === 'solved' ? tx('已核验', 'Verified') : tx('待核验', 'Unverified')}
                  </span>
                  <strong>{point.title[language]}</strong>
                  <Icon name="arrow-right" />
                </a>
              ))}
            </div>
          )}
          <a class="frontier-next" href={base + (['known', 'sources'].includes(selected) ? '@sources' : '@discussion')}>
            {['known', 'sources'].includes(selected)
              ? tx('文献选读', 'Reading list')
              : tx('进入共证讨论', 'Join the discussion')}
            <Icon name="arrow-right" />
          </a>
        </article>
      </section>
      {steps?.some(step => step.body) && <ArgumentLens language={language} steps={steps} base={base} />}
      {!!related.length && (
        <section class="frontier-relations">
          <h4>{tx('关联命题', 'Related statements')}</h4>
          {related.map(item => {
            const child = item.parent?.id === problem.id;
            const relation = child ? item.parent! : problem.parent!;
            return (
              <a key={item.id} href={'#research-open-' + item.id + '@desk'}>
                <span>{child ? relationKinds[relation.kind][language] : tx('主问题', 'Parent problem')}</span>
                <div>
                  <strong>{item.title[language]}</strong>
                  <div class="research-prose">
                    <Rich text={relation.explanation[language]} />
                  </div>
                </div>
                <Icon name="arrow-right" />
              </a>
            );
          })}
        </section>
      )}
    </>
  );
}

function ArgumentLens({ steps, base, language }: { steps: ProofStep[]; base: string; language: Props['language'] }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [current, setCurrent] = useState('');
  const graph = proofDependencies(steps);
  const numbers = new Map(steps.map((step, index) => [step.id, index + 1]));
  const live = steps.filter(step => step.body && !step.supersededBy);
  const gaps = live.filter(step => step.kind === 'gap' && !step.gapResolution);
  const connected = live.find(step => step.dependsOn?.length);
  const active = graph.byId.get(current);
  const step = active?.body ? active : (connected ?? gaps[0] ?? live[0]);
  if (!step) return null;
  const kind = (item: ProofStep) => {
    if (item.supersededBy) return tx('旧版', 'Past version');
    if (item.kind === 'gap')
      return item.gapResolution ? tx('回应已确认', 'Reply confirmed') : tx('未确认缺口', 'Open gap');
    return {
      approach: tx('证明路线', 'Approach'),
      lemma: tx('候选引理', 'Proposed lemma'),
      step: tx('推导', 'Argument'),
      counterexample: tx('候选反例', 'Possible counterexample'),
      reference: tx('文献', 'Reference'),
    }[item.kind];
  };
  const related = (id: string) => {
    const item = graph.byId.get(id);
    return item?.body ? (
      <button type="button" key={id} onClick={() => setCurrent(id)}>
        #{numbers.get(id)} · {kind(item)}
      </button>
    ) : (
      <span key={id}>
        #{numbers.get(id)} · {tx('已撤回', 'Withdrawn')}
      </span>
    );
  };
  const uses = live.filter(item => item.dependsOn?.includes(step.id));
  const parent = step.kind === 'gap' ? step.parentId : undefined;
  const replies = step.kind === 'gap' ? live.filter(item => item.parentId === step.id) : [];
  const incoming = parent ? [parent] : (step.dependsOn ?? []);
  const outgoing = parent ? replies : uses;
  return (
    <section class="argument-lens">
      <header>
        <h4>{tx('社区论证', 'Community arguments')}</h4>
        <select
          aria-label={tx('查看发言', 'Inspect contribution')}
          value={step.id}
          onChange={event => setCurrent(event.currentTarget.value)}
        >
          {steps
            .filter(item => item.body)
            .map(item => (
              <option value={item.id} key={item.id}>
                #{numbers.get(item.id)} · {kind(item)} · {item.author.name}
              </option>
            ))}
        </select>
        <a href={atlasLink(base, 'all')}>
          {tx('全题证明图谱', 'Proof atlas')} <Icon name="arrow-right" />
        </a>
      </header>
      <div class="argument-flow" aria-live="polite">
        <div>
          <strong>{parent ? tx('针对原帖', 'Regarding') : tx('引用前提', 'Premises')}</strong>
          {incoming.length ? incoming.map(related) : <span>{tx('未标注', 'None declared')}</span>}
        </div>
        {incoming.length ? <Icon name={parent ? 'arrow-left' : 'arrow-right'} /> : <span aria-hidden="true" />}
        <article>
          <b>
            #{numbers.get(step.id)} · {kind(step)} · <bdi>{step.author.name}</bdi>
          </b>
          <div class="research-prose" key={step.id}>
            <Rich text={step.body} />
          </div>
          {graph.affected.has(step.id) && <p>{tx('引用的前提需要复核。', 'Recheck the cited premises.')}</p>}
          <a href={base + '@' + (step.kind === 'gap' ? 'gap-' : '') + step.id}>
            {tx('查看原文', 'Read original')}
            <Icon name="arrow-right" />
          </a>
        </article>
        {outgoing.length ? <Icon name="arrow-right" /> : <span aria-hidden="true" />}
        <div>
          <strong>{parent ? tx('直接回应', 'Replies') : tx('直接引用', 'Direct uses')}</strong>
          {outgoing.length ? outgoing.map(item => related(item.id)) : <span>{tx('暂无', 'None yet')}</span>}
        </div>
      </div>
      {!!gaps.length && (
        <footer>
          <strong>{tx('未确认缺口', 'Open gaps')}</strong>
          {gaps.map(item => (
            <button type="button" key={item.id} aria-pressed={step.id === item.id} onClick={() => setCurrent(item.id)}>
              #{numbers.get(item.id)}
            </button>
          ))}
          <a href={base + '@gaps'}>
            {tx('全部缺口', 'All gaps')}
            <Icon name="arrow-right" />
          </a>
        </footer>
      )}
    </section>
  );
}
