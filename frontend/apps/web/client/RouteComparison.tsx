import { useEffect, useRef, useState } from 'preact/hooks';
import { routeSteps, type TeamLemma, type RouteComparison as Note } from '../communityTypes';
import { RichProse } from './richText';
import { Icon } from './ui/Icon';

import type { RoutePair as Pair } from './derivationPlan';

type Props = {
  fromCanvas?: Pair;
  lemma: TeamLemma;
  generation: number;
  language: 'zh' | 'en';
  busy: boolean;
  disabled: boolean;
  viewer: string;
  onEditing: (active: boolean) => void;
  publish: (note: Pair & { body: string }, generation: number) => Promise<boolean>;
  question: (route: number, step: number, comparison: number) => void;
};

export function RouteComparison({
  fromCanvas,
  lemma,
  generation,
  language,
  busy,
  disabled,
  viewer,
  onEditing,
  publish,
  question,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { routes = [], comparisons = [] } = lemma;
  const current = routes.filter(route => route.base === lemma.versions.length);
  const labels = {
    shared: tx('共同假设', 'Shared assumption'),
    divergence: tx('关键分歧', 'Divergence'),
    missing: tx('缺失条件', 'Missing condition'),
    bridge: tx('互补步骤', 'Bridge'),
  };
  const [selection, setSelection] = useState<number>();
  const [editing, setEditing] = useState<{ pair: Pair; generation: number }>();
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLButtonElement>(null);
  const selected = selection !== undefined ? comparisons[selection] : undefined;
  const pair = editing?.pair ?? selected ?? comparisons.at(-1);
  const stale = !!editing && editing.generation !== generation;
  const archived = !!pair && routes[pair.left - 1]?.base !== lemma.versions.length;
  const canAdd = current.length >= 2 && comparisons.length < 120;
  const change = (value: Partial<Pair>) => {
    if (editing) setEditing({ ...editing, pair: { ...editing.pair, ...value } });
  };
  const start = (preset?: Pair) => {
    if (!canAdd) return;
    const source = preset ?? (pair && !archived ? pair : undefined);
    setEditing({
      generation,
      pair: {
        left: source?.left ?? current[0]!.number,
        right: source?.right ?? current[1]!.number,
        leftStep: source?.leftStep ?? 1,
        rightStep: source?.rightStep ?? 1,
        relation: source?.relation ?? 'shared',
      },
    });
    setBody('');
    setError('');
    setExpanded(true);
    onEditing(true);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.pair-compare select')?.focus());
  };
  useEffect(() => {
    if (fromCanvas) start(fromCanvas);
  }, [fromCanvas]);
  if (!pair && current.length < 2) return null;
  const close = (saved: boolean) => {
    if (saved) setSelection(comparisons.length);
    setEditing(undefined);
    onEditing(false);
    setError('');
    setBody('');
    requestAnimationFrame(() => (saved ? heading : addButton).current?.focus());
  };
  const save = async () => {
    if (!editing || !body.trim() || busy || stale || archived || !canAdd) return;
    if (await publish({ ...editing.pair, body: body.trim() }, editing.generation)) close(true);
    else
      setError(
        tx('标注未保存，请核对最新内容。草稿仍在。', 'Not saved. Check the latest activity. Your draft is still here.'),
      );
  };
  const source = (side: 'left' | 'right') => {
    if (!pair) return null;
    const route = routes[pair[side] - 1];
    if (!route) return null;
    const left = side === 'left';
    const step = left ? pair.leftStep : pair.rightStep;
    const steps = routeSteps(route.body);
    const canQuestion = !editing && !archived && route.author.id !== viewer && route.challenges.length < 20;
    const context = left ? tx('左侧', 'Left ') : tx('右侧', 'Right ');
    return (
      <div class="comparison-source">
        {editing && !archived ? (
          <div class="comparison-pickers">
            <select
              aria-label={context + tx('路线', 'route')}
              disabled={busy}
              value={route.number}
              onChange={event => {
                const value = Number(event.currentTarget.value);
                change(left ? { left: value, leftStep: 1 } : { right: value, rightStep: 1 });
              }}
            >
              {current.map(item => (
                <option
                  key={item.number}
                  disabled={item.number === (left ? pair.right : pair.left)}
                  value={item.number}
                >
                  R{item.number} · {item.title}
                </option>
              ))}
            </select>
            <select
              aria-label={context + tx('段落', 'paragraph')}
              disabled={busy}
              value={step}
              onChange={event => {
                const value = Number(event.currentTarget.value);
                change(left ? { leftStep: value } : { rightStep: value });
              }}
            >
              {steps.map((part, index) => (
                <option value={index + 1} key={index} title={part.slice(0, 100)}>
                  § {index + 1}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div class="comparison-label">
            <b>
              R{route.number} · §{step}
            </b>
            <bdi>{route.author.name}</bdi>
          </div>
        )}
        <strong>{route.title}</strong>
        <RichProse text={steps[step - 1] ?? ''} />
        {steps.length > 1 && !editing && (
          <details>
            <summary>{tx('完整路线', 'Full route')}</summary>
            <RichProse text={route.body} />
          </details>
        )}
        {canQuestion && (
          <button
            type="button"
            class="community-link"
            disabled={disabled || busy}
            onClick={() => question(route.number, step, selected ? selection! + 1 : comparisons.length)}
          >
            {tx('质疑 R', 'Question R')}
            {route.number}
          </button>
        )}
      </div>
    );
  };
  const note = selected ?? comparisons.at(-1);
  const base = pair && routes[pair.left - 1]?.base;
  const previous = base ? 'v' + base : tx('初稿前', 'Pre-draft');
  return (
    <section class="pair-compare" data-relation={pair?.relation} aria-label={tx('路线对照', 'Route comparison')}>
      <div class="comparison-top">
        <button
          type="button"
          ref={heading}
          disabled={!!editing}
          class="comparison-title"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <Icon name="route" />
          {tx('路线对照', 'Compare routes')} <span>{comparisons.length}</span>
        </button>
        {canAdd && !editing && (
          <button
            ref={addButton}
            type="button"
            class="community-link"
            disabled={disabled || busy}
            onClick={() => start()}
          >
            <Icon name="plus" />
            {tx('添加标注', 'Add note')}
          </button>
        )}
      </div>
      {expanded && (
        <>
          {!pair && (
            <p class="team-muted">
              {tx(
                '从两条路线各选一段，记录共同假设、关键分歧、缺失条件或互补步骤。',
                'Choose a passage from each route to compare assumptions, gaps or supporting steps.',
              )}
            </p>
          )}
          {!editing && comparisons.length > 0 && (
            <div class="comparison-index">
              {comparisons.map((item, index) => (
                <button
                  key={index}
                  type="button"
                  aria-pressed={item === note}
                  data-relation={item.relation}
                  onClick={() => setSelection(index)}
                >
                  {labels[item.relation]}{' '}
                  <span>
                    R{item.left} ↔ R{item.right}
                  </span>
                </button>
              ))}
            </div>
          )}
          {pair && (
            <>
              {archived && (
                <div class="team-muted">
                  {tx('历史标注 · ', 'Archived · ')}
                  {previous}
                </div>
              )}
              <div class="comparison-columns">
                {source('left')}
                <div class="comparison-join" aria-hidden="true">
                  ↔
                </div>
                {source('right')}
              </div>
            </>
          )}
          {editing ? (
            <form
              class="comparison-form"
              onSubmit={event => {
                event.preventDefault();
                void save();
              }}
            >
              <label>
                {tx('两段的关系', 'Relationship')}
                <select
                  disabled={busy}
                  value={editing.pair.relation}
                  onChange={event => change({ relation: event.currentTarget.value as Note['relation'] })}
                >
                  {Object.entries(labels).map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <textarea
                aria-label={tx('标注内容', 'Note')}
                disabled={busy}
                rows={3}
                maxLength={2000}
                required
                value={body}
                placeholder={tx(
                  '指出具体条件或推导，公式用 $…$。标注仅组内可见。',
                  'Compare the passages. Use $…$ for math. Group only.',
                )}
                onInput={event => setBody(event.currentTarget.value)}
              />
              {body.trim() && (
                <div class="comparison-preview">
                  <RichProse text={body} />
                </div>
              )}
              {error && <div role="alert">{error}</div>}
              {stale && (
                <div role="alert">
                  {tx('引理已更新，草稿已保留。', 'Lemma updated. Draft kept. ')}
                  {archived ? (
                    tx(
                      '原路线已归档，请复制草稿后重新选择。',
                      'The routes are archived. Copy your draft and choose again.',
                    )
                  ) : (
                    <button
                      type="button"
                      class="community-link"
                      disabled={busy}
                      onClick={() => {
                        setEditing({ ...editing, generation });
                        setError('');
                      }}
                    >
                      {tx('已核对更新', 'I checked the update')}
                    </button>
                  )}
                </div>
              )}
              <div class="der-tools">
                <span class="team-muted">{body.length} / 2000</span>
                <button type="button" class="community-link" disabled={busy} onClick={() => close(false)}>
                  {tx('取消', 'Cancel')}
                </button>
                <button
                  type="submit"
                  class="button primary"
                  disabled={busy || stale || !canAdd || !body.trim() || archived}
                >
                  {tx('发布标注', 'Share note')}
                </button>
              </div>
            </form>
          ) : (
            note && (
              <div class="comparison-reading" aria-live="polite">
                <div>
                  <b>{labels[note.relation]}</b> · <bdi>{note.author.name}</bdi>
                </div>
                <RichProse text={note.body} />
              </div>
            )
          )}
        </>
      )}
    </section>
  );
}
