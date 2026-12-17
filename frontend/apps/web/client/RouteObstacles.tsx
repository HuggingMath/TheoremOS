import { useState } from 'preact/hooks';
import type { routeObstacles } from './proofPriorities';
import { atlasLink, comparisonLink, manuscriptLink, reviewLink } from './proofReviews';
import { Rich } from './richText';

type Obstacles = ReturnType<typeof routeObstacles>;
type Props = { language: 'zh' | 'en'; base: string; data: Obstacles };

export function RouteObstacles({ language, base, data }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [choice, setChoice] = useState<{ route: string; step?: string }>();
  const { routes, numbers } = data;
  const route = routes.find(entry => entry.id === choice?.route) ?? routes[0];
  if (!route) return null;
  const { issues } = route;
  const index = Math.max(
    0,
    issues.findIndex(issue => issue.item.step.id === choice?.step),
  );
  const { item, uses, direct, origin: root } = issues[index]!;
  const { step, open, objections, rechecks, stale, routes: shared } = item;
  const number = (id: string) => `#${numbers.get(id) ?? '?'}`;
  const move = (direction: number) => {
    const target = issues[(index + direction + issues.length) % issues.length]!;
    setChoice({ route: route.id, step: target.item.step.id });
  };
  const evidence = atlasLink(base, 'bottlenecks', step.id);
  const question = item.awaitingReply ?? open[0];
  const review = objections.find(entry => entry.verdict === 'counterexample') ?? objections[0];
  const check = rechecks[0];
  const detail = () => {
    if (review) {
      const counter = review.verdict === 'counterexample';
      return {
        label: counter ? tx('候选反例', 'Proposed counterexample') : tx('条件存疑', 'Missing assumption'),
        quote: review.exchange?.findLast(entry => entry.outcome === 'upheld') ?? review,
        action: counter ? tx('核对反例', 'Examine counterexample') : tx('查看评议', 'Read objection'),
        href: reviewLink(base, 'all', step.id, review.author.id),
      };
    }
    if (question)
      return {
        label: item.awaitingReply ? tx('待回应缺口', 'Unanswered gap') : tx('缺口待确认', 'Gap awaiting confirmation'),
        quote: question,
        action: item.awaitingReply ? tx('回应缺口', 'Discuss gap') : tx('核对回应', 'Read replies'),
        href: `${base}@gap-${question.id}`,
      };
    if (check)
      return {
        label: tx('批注复核仍有异议', 'Annotation still open'),
        quote: check,
        action: tx('对照修订', 'Compare revisions'),
        href: comparisonLink(base, root, step.id, check.annotationId),
      };
    if (stale.length)
      return {
        label: tx('引用前提有变', 'Premise changed'),
        quote: undefined,
        action: tx('核对前提', 'Check premises'),
        href: evidence,
      };
    return {
      label: tx('独立复核', 'Independent check'),
      quote: step.check,
      action: tx('参与复核', 'Join check'),
      href: evidence,
    };
  };
  const { label, quote, action, href } = detail();
  const routeTitle = (entry: typeof route) => `${number(entry.id)} · ${entry.title || tx('共证路线', 'Approach')}`;
  return (
    <div class="route-obstacles">
      <div class="obstacle-head">
        <h4>{tx('关键障碍', 'Key obstacles')}</h4>
        {issues.length > 1 && (
          <div class="obstacle-switch">
            <button aria-label={tx('上一处障碍', 'Previous obstacle')} onClick={() => move(-1)}>
              ←
            </button>
            <span>
              {index + 1} / {issues.length}
            </span>
            <button aria-label={tx('下一处障碍', 'Next obstacle')} onClick={() => move(1)}>
              →
            </button>
          </div>
        )}
      </div>
      {routes.length > 1 ? (
        <select
          aria-label={tx('切换研究路线', 'Select approach')}
          value={route.id}
          title={routeTitle(route)}
          onChange={event => setChoice({ route: event.currentTarget.value })}
        >
          {routes.map(entry => (
            <option key={entry.id} value={entry.id}>
              {routeTitle(entry)}
            </option>
          ))}
        </select>
      ) : (
        <strong class="obstacle-title">{routeTitle(route)}</strong>
      )}
      <div aria-live="polite" aria-atomic="true">
        <div class="progress-credit">
          <strong>{label}</strong>
          <span>
            {step.kind === 'lemma' && tx('引理 ', 'Lemma ')}
            {number(step.id)}
          </span>
          {root !== route.id && (
            <span>
              {tx('来自路线', 'From approach')} {number(root)}
            </span>
          )}
        </div>
        <blockquote class="research-prose">
          {quote ? (
            <Rich text={quote.body} />
          ) : (
            tx(
              `所引的 ${stale.map(number).join('、')} 已修订或撤回。请核对本步所用的条件是否仍成立。`,
              `Premises ${stale.map(number).join(', ')} changed or were withdrawn. Check which assumptions still hold.`,
            )
          )}
        </blockquote>
        <div class="progress-credit">
          {quote && <bdi>{quote.author.name}</bdi>}
          {review?.exchange?.at(-1)?.outcome === 'response' && <span>{tx('作者已回应', 'Author replied')}</span>}
          {shared > 1 && <span>{tx(`涉及 ${shared} 条路线`, `Across ${shared} approaches`)}</span>}
        </div>
      </div>
      {step.kind !== 'gap' && (
        <details key={route.id + step.id}>
          <summary>
            {tx('对照原推导', 'Read argument')}
            {!!uses.length && (
              <span>
                {tx(
                  `直接引用 ${direct} · 间接依赖 ${uses.length - direct}`,
                  `Direct ${direct} · Indirect ${uses.length - direct}`,
                )}
              </span>
            )}
          </summary>
          <div class="research-prose">
            <Rich text={step.body} />
          </div>
          <a href={manuscriptLink(base, root, step.id)}>
            {tx('手稿原文', 'Read manuscript')} {number(step.id)} ↗
          </a>
          {[true, false].map(immediate => {
            const group = uses.filter(use => (use.depth === 1) === immediate);
            return group.length ? (
              <div key={String(immediate)} class="progress-credit">
                {immediate ? tx('直接引用', 'Direct uses') : tx('间接依赖', 'Indirect uses')}
                {group.map(use => (
                  <a key={use.step.id} href={manuscriptLink(base, route.id, use.step.id)}>
                    {number(use.step.id)}
                  </a>
                ))}
              </div>
            ) : null;
          })}
        </details>
      )}
      <nav>
        <a href={href}>{action} →</a>
        {href !== evidence && <a href={evidence}>{tx('查看核查依据', 'View evidence')}</a>}
        {href === evidence && <a href={atlasLink(base, 'all', step.id)}>{tx('查看图谱', 'View atlas')}</a>}
      </nav>
    </div>
  );
}
