import { useMemo, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { DistanceFigure, isDistanceProblem } from './DistanceFigure';
import { goldbachData, primePairs } from './goldbachData';
import { openProblems, relationKinds, type OpenProblem } from './openProblems';
import { reviewLink } from './proofReviews';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = { problem: OpenProblem; language: 'zh' | 'en' };

export function SourceTitle({ title }: { title: string }) {
  const [credit, ...parts] = title.split(' · ');
  return (
    <>
      {parts.length > 0 && <small>{credit}</small>}
      {parts.length ? parts.join(' · ') : title}
    </>
  );
}

function DiscussionFacts({ problem, language }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  return (
    <div class="discussion-facts">
      <section>
        <h3>{tx('待证命题', 'Open question')}</h3>
        <div class="research-prose">
          <Rich text={problem.statement[language]} />
        </div>
      </section>
      <section>
        <h3>{tx('已知结果', 'Known results')}</h3>
        <div class="research-prose">
          <Rich text={problem.known[language]} />
        </div>
      </section>
    </div>
  );
}

export function DiscussionContext({ problem, language }: Props) {
  return (
    <details class="discussion-context">
      <summary>
        <Icon name="book-open" />
        {language === 'zh' ? '命题与已知结果' : 'Statement and known results'}
        <Icon name="chevron-down" />
      </summary>
      <DiscussionFacts {...{ problem, language }} />
    </details>
  );
}

export function DiscussionOpening({
  problem,
  language,
  action,
  ideas,
  reload,
}: Props & { action: ComponentChildren; ideas: ComponentChildren; reload: ComponentChildren }) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const linked = openProblems.filter(item => item.id === problem.parent?.id || item.parent?.id === problem.id);
  const [expanded, setExpanded] = useState(false);
  const distance = isDistanceProblem(problem);
  const goldbach = problem.id === 'goldbach';
  const base = '#research-open-' + problem.id;
  const source = (
    <div class="reading-source">
      <div class="reading-heading">
        <h3>{tx('问题出处', 'Primary source')}</h3>
        <a href={base + '@sources'}>
          {tx('文献选读', 'Reading list')} <Icon name="arrow-right" />
        </a>
      </div>
      <a class="reading-article" href={problem.source.url} target="_blank" rel="noopener noreferrer">
        <SourceTitle title={problem.source.title} /> <Icon name="arrow-up-right" />
      </a>
    </div>
  );
  return (
    <section class="research-reading" aria-labelledby="discussion-question">
      <div class="discussion-feature">
        <div class="reading-question">
          <h2 id="discussion-question">{tx('未解之处', 'What remains open')}</h2>
          <div class="research-prose">
            <Rich text={problem.gap[language]} />
          </div>
          <div class="reading-launch">
            {action}
            <button
              type="button"
              class="context-toggle"
              aria-expanded={expanded}
              aria-controls="discussion-background"
              onClick={() => {
                setExpanded(!expanded);
                if (!expanded)
                  requestAnimationFrame(() =>
                    document.getElementById('discussion-background')?.scrollIntoView({ block: 'nearest' }),
                  );
              }}
            >
              {tx('命题与已知结果', 'Statement and known results')}
              <Icon name={expanded ? 'chevron-up' : 'chevron-down'} />
            </button>
          </div>
        </div>
        {distance ? <DistanceFigure language={language} /> : goldbach ? <PrimePairs language={language} /> : source}
      </div>
      <div id="discussion-background" hidden={!expanded}>
        {expanded && <DiscussionFacts {...{ problem, language }} />}
      </div>
      <div class="reading-argument">
        <div class="reading-heading">
          <h3>{tx('研究切入点', 'Starting points')}</h3>
          <span class="proof-stats">{reload}</span>
        </div>
        {ideas}
      </div>
      {(distance || goldbach || !!linked.length) && (
        <aside class="reading-margin">
          {(distance || goldbach) && source}
          {!!linked.length && (
            <nav aria-label={tx('关联问题', 'Related problems')}>
              {linked.map(item => (
                <a key={item.id} href={'#research-open-' + item.id}>
                  <span>
                    {item.parent?.id === problem.id
                      ? relationKinds[item.parent.kind][language]
                      : tx('主问题', 'Parent')}
                  </span>
                  <b>{item.title[language]}</b>
                  <Icon name="arrow-right" />
                </a>
              ))}
            </nav>
          )}
        </aside>
      )}
    </section>
  );
}

const pairLimit = 360;

function PrimePairs({ language }: Pick<Props, 'language'>) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [even, setEven] = useState(240);
  const [index, setIndex] = useState(3);
  const pairs = useMemo(() => primePairs(even), [even]);
  const profile = useMemo(() => {
    const { counts } = goldbachData();
    return Array.from({ length: pairLimit / 2 - 1 }, (_, offset) => counts[4 + 2 * offset]!);
  }, []);
  const prime = pairs[index]!;
  const other = even - prime;
  const ordered = profile[(even - 4) / 2]!;
  const change = (delta: number) => setIndex(previous => (previous + delta + pairs.length) % pairs.length);
  const radiusOf = (value: number) => 150 - (300 * value) / even;
  const choose = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const position = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    const target = Math.hypot(position.x - 160, (position.y - 138) / 0.9);
    let closest = 0;
    for (let slot = 1; slot < pairs.length; slot++) {
      if (Math.abs(radiusOf(pairs[slot]!) - target) < Math.abs(radiusOf(pairs[closest]!) - target)) closest = slot;
    }
    setIndex(closest);
  };
  const spread = Math.min(144, Math.max(20, radiusOf(prime)));
  const peak = Math.ceil(Math.max(...profile) / 10) * 10;
  const selectEven = (value: number) => {
    setIndex(0);
    setEven(value);
  };
  const selectPoint = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const box = svg.getBoundingClientRect();
    let best = Infinity;
    let closest = even;
    profile.forEach((count, offset) => {
      const horizontal = box.left + (offset * box.width) / (profile.length - 1);
      const vertical = box.top + ((54 - (52 * count) / peak) * box.height) / 56;
      const error = (clientX - horizontal) ** 2 + (clientY - vertical) ** 2;
      if (error < best) {
        best = error;
        closest = 4 + offset * 2;
      }
    });
    selectEven(closest);
  };
  const marker = (356 * (even - 4)) / (pairLimit - 4);
  return (
    <figure class="prime-pairs">
      <figcaption>
        <span>{tx('素数分拆', 'Prime pairs')}</span>
        <span>
          {tx(
            `${pairs.length} 组 · ${ordered} 种有序表示`,
            pairs.length + ' pair' + (pairs.length === 1 ? '' : 's') + ' · ' + ordered + ' ordered',
          )}
        </span>
      </figcaption>
      <svg
        viewBox="0 0 320 172"
        role="img"
        aria-label={tx('选取圆弧查看两端的素数', 'Select an arc to inspect its primes')}
        fill="none"
        onClick={event => choose(event.currentTarget, event.clientX, event.clientY)}
      >
        <path d="M10 138H310 M160 6V138" stroke="currentColor" opacity=".48" strokeDasharray="3 4" />
        {Array.from({ length: 51 }, (_, mark) => (
          <path
            key={mark}
            d={'M' + (10 + mark * 6) + ' 138v' + (mark % 5 === 0 ? 8 : 3)}
            stroke="currentColor"
            opacity={mark % 5 === 0 ? 0.8 : 0.32}
          />
        ))}
        {pairs.length === 1 && prime === other && (
          <text
            x="160"
            y="77"
            textAnchor="middle"
            font-size="22"
            fill="#ffdb99"
            stroke="#112f40"
            strokeWidth="5"
            paintOrder="stroke"
          >
            p = q = {prime}
          </text>
        )}
        {pairs.map(value => {
          const radius = radiusOf(value);
          const selected = value === prime;
          return (
            <g key={value} class={selected ? 'pair-selected' : undefined}>
              <title>
                {value} + {even - value} = {even}
              </title>
              {radius > 0 ? (
                <>
                  <path
                    d={
                      'M' +
                      (160 - radius) +
                      ' 138 A' +
                      radius +
                      ' ' +
                      radius * 0.9 +
                      ' 0 0 1 ' +
                      (160 + radius) +
                      ' 138'
                    }
                    stroke="currentColor"
                    fill={selected ? '#ffce8310' : 'none'}
                  />
                  <circle cx={160 + radius} cy="138" r={selected ? 4 : 2} fill="currentColor" />
                </>
              ) : (
                <circle cx="160" cy="138" r={selected ? 10 : 5} stroke="currentColor" />
              )}
              <circle cx={160 - radius} cy="138" r={selected ? 4 : 2} fill="currentColor" />
            </g>
          );
        })}
        {(prime === other ? [prime] : [prime, other]).map((value, position) => (
          <text
            key={value}
            x={prime === other ? 160 : 160 + (position ? spread : -spread)}
            y="165"
            textAnchor="middle"
            font-size="14"
            font-weight="500"
            fill="#ffdb99"
          >
            {value}
          </text>
        ))}
      </svg>
      <div class="pair-equation">
        <button
          type="button"
          disabled={pairs.length === 1}
          aria-label={tx('上一组素数', 'Previous prime pair')}
          onClick={() => change(-1)}
        >
          <Icon name="chevron-left" />
        </button>
        <output aria-live="polite" aria-atomic="true">
          {prime} + {other} = {even}
        </output>
        <button
          type="button"
          disabled={pairs.length === 1}
          aria-label={tx('下一组素数', 'Next prime pair')}
          onClick={() => change(1)}
        >
          <Icon name="chevron-right" />
        </button>
      </div>
      <label class="pair-profile">
        <span>
          {tx('有序表示数', 'Ordered representations')}
          <b>N = {even}</b>
        </span>
        <span class="profile-chart">
          <span class="profile-scale" aria-hidden="true">
            <span>{peak}</span>
            <span>{peak / 2}</span>
            <span>0</span>
          </span>
          <svg
            viewBox="0 0 356 56"
            preserveAspectRatio="none"
            aria-hidden="true"
            onClick={event => selectPoint(event.currentTarget, event.clientX, event.clientY)}
          >
            <path d="M0 54H356M0 28H356M0 2H356" stroke="#bde5df" opacity=".28" strokeDasharray="2 4" />
            {profile.map((count, offset) => (
              <circle
                key={offset}
                cx={offset * 2}
                cy={54 - (52 * count) / peak}
                r="1.65"
                fill="#84dad1"
                opacity=".84"
              />
            ))}
            <path d={'M' + marker + ' 0v56'} stroke="#ffcf88" strokeWidth="1.5" />
            <circle
              cx={marker}
              cy={54 - (52 * ordered) / peak}
              r="4"
              fill="#ffcf88"
              stroke="#102f40"
              strokeWidth="1.5"
            />
          </svg>
        </span>
        <input
          type="range"
          min="4"
          max={pairLimit}
          step="2"
          value={even}
          aria-label={tx('选择偶数', 'Select even number')}
          aria-valuetext={tx(
            `偶数 ${even}，有序表示 ${ordered} 种`,
            even + ', ' + ordered + ' ordered representations',
          )}
          onInput={event => selectEven(event.currentTarget.valueAsNumber)}
        />
        <span class="profile-axis" aria-hidden="true">
          <span>4</span>
          <span>90</span>
          <span>180</span>
          <span>270</span>
          <span>{pairLimit}</span>
        </span>
      </label>
      <p>
        {tx(
          '选取散点切换偶数，点选圆弧查看分拆。相同素数只计一次。',
          'Select a dot to change the even number or an arc to see a pair. Equal primes count only once.',
        )}
      </p>
    </figure>
  );
}

export function ProblemPlate({ problem, language }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const base = '#research-open-' + problem.id;
  return (
    <aside class="problem-plate">
      <div class="plate-heading">{tx('待证命题', 'Open question')}</div>
      <div class="research-prose">
        <Rich text={problem.statement[language]} />
      </div>
      {problem.id === 'goldbach' && <PrimePairs language={language} />}
      <div class="plate-gap research-prose">
        <Rich text={problem.gap[language]} />
      </div>
      <a href={base + '@sources'}>
        <Icon name="book-open" />
        {tx('查阅文献', 'Read references')}
        <Icon name="arrow-right" />
      </a>
    </aside>
  );
}

type OpeningProps = Props & { mode: 'tree' | 'manuscript'; draft?: string; hasDiscussion?: boolean };

export function ProofOpening({ problem, language, mode, draft, hasDiscussion }: OpeningProps) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const base = '#research-open-' + problem.id;
  const tree = mode === 'tree';
  const points = problem.startingPoints;
  return (
    <section class="proof-spread" aria-labelledby="opening-title">
      <div class="proof-opening">
        <h2 id="opening-title">
          {tree ? tx('研究问题树', 'Research question tree') : tx('共证手稿', 'Collaborative manuscript')}
        </h2>
        <p role="status">
          {tree
            ? tx(
                '尚未提出独立子问题。同行对某个前提有分歧时，可以从评议中发起子问题。',
                'No independent questions yet. A disputed assumption in a review can become a separate question.',
              )
            : tx(
                '尚无公开推导。首条路线发布后，手稿会按推导顺序汇集论证、批注与引用。',
                'No public arguments yet. Once an approach is published, its arguments, annotations and references will appear here in order.',
              )}
        </p>
        {draft && (
          <a class="community-link" href={draft}>
            {tx('继续编辑草稿', 'Resume draft')} <Icon name="arrow-right" />
          </a>
        )}
        {tree && points?.length ? (
          <div class="opening-questions">
            <h3>{tx('可讨论的方向', 'Possible directions')}</h3>
            {points.map(point => (
              <section key={point.title.en}>
                <h4>{point.title[language]}</h4>
                <div class="research-prose">
                  <Rich text={(point.focus?.summary ?? point.question)[language]} />
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div class="opening-notes">
            {!tree && (
              <>
                <h3>{tx('已知结果', 'Known results')}</h3>
                <div class="research-prose">
                  <Rich text={problem.known[language]} />
                </div>
              </>
            )}
            <h3>{tx('研究切入点', 'A possible direction')}</h3>
            <div class="research-prose">
              <Rich text={problem.direction[language]} />
            </div>
          </div>
        )}
        <nav>
          <a class="button primary" href={base + '@discussion'}>
            {tx('进入共证讨论', 'Join the discussion')}
            <Icon name="arrow-right" />
          </a>
          {tree && hasDiscussion && (
            <a class="community-link" href={reviewLink(base, 'all')}>
              {tx('查看同行评议', 'Read peer reviews')}
            </a>
          )}
        </nav>
      </div>
      <ProblemPlate problem={problem} language={language} />
    </section>
  );
}
