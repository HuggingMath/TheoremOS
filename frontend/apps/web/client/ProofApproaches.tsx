import { useEffect, useRef, useState } from 'preact/hooks';
import { approachTitle, type Branch } from './proofGraph';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  language: 'zh' | 'en';
  branches: Branch[];
  numbers: ReadonlyMap<string, number>;
  unread: ReadonlyMap<string, number>;
};

function RouteDiagram({ entries, numbers, language }: Pick<Props, 'numbers' | 'language'> & Pick<Branch, 'entries'>) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const positions = new Map(entries.map((step, index) => [step.id, index]));
  const gap = tx('缺口', 'Gap');
  const answered = tx('回应已确认', 'Reply confirmed');
  const withdrawn = tx('已撤回', 'Withdrawn');
  const pitch = 46;
  const minPitch = entries.some(step => (numbers.get(step.id) ?? 0) > 99) ? 42 : 28;
  const label = tx('回复关系', 'Reply links');
  const [highlight, setHighlight] = useState('');
  const names = {
    approach: tx('证明路线', 'Approach'),
    step: tx('推导', 'Step'),
    lemma: tx('候选引理', 'Proposed lemma'),
    gap,
    counterexample: tx('候选反例', 'Possible counterexample'),
    reference: tx('文献', 'Reference'),
  };
  const nodes = entries.map((step, index) => {
    const parent = step.originalId ?? step.parentId;
    const start = parent ? positions.get(parent) : undefined;
    const status = !step.body ? 'withdrawn' : step.kind === 'gap' ? (step.gapResolution ? 'answered' : 'gap') : 'step';
    const title = !step.body
      ? withdrawn
      : step.originalId
        ? tx('作者修订', 'Revision')
        : status === 'answered'
          ? answered
          : names[step.kind];
    const description = [
      '#' + numbers.get(step.id),
      title,
      step.body ? step.author.name : '',
      start === undefined ? '' : tx('接续 #', 'After #') + numbers.get(parent!),
    ]
      .filter(Boolean)
      .join(' · ');
    return { id: step.id, index, start, status, description, revision: !!step.originalId };
  });
  return (
    <div class="route-diagram" role="group" aria-label={label}>
      <div class="route-key">
        <span>{label}</span>
        {nodes.some(node => node.status === 'gap') && <span data-status="gap">{gap}</span>}
        {nodes.some(node => node.status === 'answered') && <span data-status="answered">{answered}</span>}
        {nodes.some(node => node.status === 'withdrawn') && <span data-status="withdrawn">{withdrawn}</span>}
      </div>
      <div class="route-track">
        <div style={{ width: nodes.length * pitch, minWidth: nodes.length * minPitch, maxWidth: '100%' }}>
          <svg
            aria-hidden="true"
            width="100%"
            viewBox={'0 0 ' + pitch * nodes.length + ' 32'}
            preserveAspectRatio="none"
            height="32"
            fill="none"
          >
            {nodes.map(({ id, index, start, revision }) => {
              if (start === undefined) return null;
              const left = (start + 0.5) * pitch;
              const right = (index + 0.5) * pitch;
              const rise = Math.min(36, 12 + 8 * (index - start - 1));
              const lit = highlight === id || highlight === entries[start]!.id;
              return (
                <path
                  key={id}
                  d={`M${left} 30C${left} ${30 - rise} ${right} ${30 - rise} ${right} 30`}
                  vector-effect="non-scaling-stroke"
                  stroke="currentColor"
                  strokeWidth={lit ? 2.3 : 1.5}
                  opacity={lit ? 1 : highlight ? 0.27 : 0.6}
                  strokeDasharray={revision ? '4 3' : undefined}
                />
              );
            })}
          </svg>
          {nodes.map(({ id, status, description }) => (
            <button
              type="button"
              key={id}
              aria-controls={'proof-' + id}
              aria-label={description}
              title={description}
              data-status={status}
              onMouseEnter={() => setHighlight(id)}
              onMouseLeave={() => setHighlight('')}
              onFocus={() => setHighlight(id)}
              onBlur={() => setHighlight('')}
              onClick={() => {
                const article = document.getElementById('proof-' + id);
                article?.focus({ preventScroll: true });
                article?.scrollIntoView({ block: 'start' });
              }}
            >
              <span aria-hidden="true">#{numbers.get(id)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProofApproaches({ language, branches, numbers, unread }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const label = tx('路线目录', 'Approaches');
  const list = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState('');
  const routes = branches.map(({ entries, gaps }) => {
    const id = entries[0]!.id;
    const title = approachTitle(entries) || tx('未命名路线', 'Untitled approach');
    const count = entries.filter(step => step.body).length;
    const updates = unread.get(id);
    const summary = [
      tx(`${count} 条贡献`, `${count} contribution${count === 1 ? '' : 's'}`),
      gaps ? tx(`${gaps} 处缺口`, `${gaps} gap${gaps === 1 ? '' : 's'}`) : '',
    ]
      .filter(Boolean)
      .join(' · ');
    return {
      id,
      entries,
      title,
      number: numbers.get(id),
      summary,
      fresh: updates ? tx(`${updates} 条未读`, `${updates} unread`) : '',
    };
  });
  const active = routes.find(route => route.id === current) ?? routes[0]!;

  useEffect(() => {
    const sections = branches.map(branch => document.getElementById(`approach-${branch.entries[0]!.id}`));
    let frame = 0;
    const sync = () => {
      frame = 0;
      const line = Math.min(window.innerHeight * 0.4, 200);
      const index = sections.findIndex(section => section && section.getBoundingClientRect().bottom > line);
      setCurrent((branches[index] ?? branches.at(-1)!).entries[0]!.id);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    const observer = new ResizeObserver(schedule);
    for (const section of sections) if (section) observer.observe(section);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [branches]);

  useEffect(() => {
    const rail = list.current;
    const item = rail?.querySelector<HTMLElement>('[aria-current]');
    if (!rail || !item || rail.scrollHeight <= rail.clientHeight) return;
    const top = item.offsetTop;
    const bottom = top + item.offsetHeight;
    if (top < rail.scrollTop) rail.scrollTop = top;
    else if (bottom > rail.scrollTop + rail.clientHeight) rail.scrollTop = bottom - rail.clientHeight;
  }, [active.id, branches]);

  const jump = (id: string) => {
    const section = document.getElementById(`approach-${id}`);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: 'start' });
    const rail = list.current;
    if (rail?.offsetHeight && rail.parentElement) {
      const top = rail.parentElement.getBoundingClientRect().top;
      if (top < 0) window.scrollBy({ top: Math.max(top - 24, -Math.min(164, window.innerHeight * 0.3)) });
    }
  };
  return (
    <nav class="proof-directory" aria-label={label}>
      <div class="directory-heading">
        <Icon name="list" />
        {label}
      </div>
      <div class="directory-list" ref={list}>
        {routes.map(route => (
          <button
            type="button"
            key={route.id}
            aria-current={active === route ? 'location' : undefined}
            aria-controls={`approach-${route.id}`}
            onClick={() => jump(route.id)}
          >
            <span class="directory-number">#{route.number}</span>
            <span class="directory-title">
              <Rich inline text={route.title} />
            </span>
            <span class="directory-info">
              {route.summary}
              {route.fresh && <strong>{route.fresh}</strong>}
            </span>
          </button>
        ))}
      </div>
      <label class="directory-picker">
        <Icon name="list" />
        <span aria-hidden="true">
          #{active.number}　<Rich text={active.title} inline />
        </span>
        <Icon name="chevron-down" />
        <select
          aria-label={tx('切换证明路线', 'Switch approach')}
          value={active.id}
          onChange={event => jump(event.currentTarget.value)}
        >
          {routes.map(route => (
            <option key={route.id} value={route.id}>
              #{route.number} {route.title} · {route.summary}
              {route.fresh && ` · ${route.fresh}`}
            </option>
          ))}
        </select>
      </label>
      {active.entries.length > 1 && (
        <RouteDiagram key={active.id} entries={active.entries} numbers={numbers} language={language} />
      )}
    </nav>
  );
}
