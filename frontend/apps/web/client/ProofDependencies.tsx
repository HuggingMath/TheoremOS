import { useMemo, useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import type { proofDependencies } from './proofGraph';
import { reviewLink, reviewStatus } from './proofReviews';

type Common = {
  language: 'zh' | 'en';
  numbers: Map<string, number>;
  graph: ReturnType<typeof proofDependencies>;
};

type PickerProps = Common & {
  previous?: ProofStep;
  selected: string[];
  onChange: (ids: string[]) => void;
};

export function ProofPremises({ language, graph, numbers, previous, selected, onChange }: PickerProps) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [search, setSearch] = useState('');
  const choices = useMemo(() => {
    const steps = [...graph.byId.values()];
    const origin = previous?.originalId ?? previous?.id;
    const family = steps.filter(step => (step.originalId ?? step.id) === origin).map(step => step.id);
    const blocked = new Set([...family, ...graph.downstream(family).map(item => item.step.id)]);
    return steps.filter(step => reviewStatus(step) && !step.supersededBy && !blocked.has(step.id));
  }, [graph, previous]);
  if (!choices.length && !selected.length) return null;
  const query = search.trim().toLowerCase();
  const matches = choices.filter(step =>
    `#${numbers.get(step.id)} ${step.title ?? ''} ${step.author.name} ${step.body}`.toLowerCase().includes(query),
  );
  const stale = selected.filter(id => !choices.some(step => step.id === id));
  return (
    <details class="premise-picker" open={stale.length > 0}>
      <summary>
        {tx('引用推导前提', 'Cite premises')} · {selected.length} / 12
        {selected.map(id => `  #${numbers.get(id)}`)}
      </summary>
      <p>
        {tx(
          '只勾选这一步实际用到的推导。引用固定到所选版本。',
          'Select only the arguments used here. Citations stay on the selected version.',
        )}
      </p>
      {stale.map(id => {
        const latest = graph.byId.get(id)?.supersededBy;
        const replacement = choices.find(item => item.id === latest && !selected.includes(item.id));
        return (
          <div key={id} class="proof-actions">
            <button type="button" class="community-link" onClick={() => onChange(selected.filter(key => key !== id))}>
              #{numbers.get(id)} · {tx('已修订或撤回，移除此引用', 'Revised or withdrawn. Remove citation')}
            </button>
            {replacement && (
              <button
                type="button"
                class="community-link"
                onClick={() => onChange(selected.map(key => (key === id ? replacement.id : key)))}
              >
                {tx('改引新版', 'Cite latest version')} #{numbers.get(replacement.id)}
              </button>
            )}
          </div>
        );
      })}
      <input
        type="search"
        aria-label={tx('搜索推导前提', 'Find premises')}
        placeholder={tx('按编号、作者或推导内容查找', 'Find by number, author or text')}
        value={search}
        onInput={event => setSearch(event.currentTarget.value)}
      />
      <div class="premise-list">
        {matches.map(step => {
          const checked = selected.includes(step.id);
          return (
            <label key={step.id}>
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && selected.length >= 12}
                onChange={() => onChange(checked ? selected.filter(id => id !== step.id) : [...selected, step.id])}
              />
              <b>#{numbers.get(step.id)}</b>
              <span>
                <bdi>{step.author.name}</bdi> · {step.title || step.body.slice(0, 110)}
              </span>
            </label>
          );
        })}
        {!matches.length && <p>{tx('没有匹配的推导。', 'No matching arguments.')}</p>}
      </div>
    </details>
  );
}

type FlowProps = Common & { step: ProofStep; base: string };

export function ProofFlow({ language, graph, numbers, step, base }: FlowProps) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const uses = graph.downstream([step.id]);
  const premises = step.dependsOn ?? [];
  if (!uses.length && !premises.length) return null;
  const warning = graph.affected.has(step.id);
  const challenged = reviewStatus(step) === 'disputed';
  const node = (id: string) => {
    const item = graph.byId.get(id);
    const label = `#${numbers.get(id) ?? '?'}`;
    if (!item?.body) {
      return (
        <span key={id} class="flow-missing">
          {label} · {tx('已撤回', 'Withdrawn')}
        </span>
      );
    }
    const disputed = reviewStatus(item) === 'disputed';
    const note = item.supersededBy
      ? tx('旧版', 'Older version')
      : disputed
        ? tx('有异议', 'Challenged')
        : graph.affected.has(id)
          ? tx('需复核', 'Recheck')
          : '';
    return (
      <a key={id} href={reviewLink(base, 'all', id)} title={item.title || item.body.slice(0, 140)}>
        {label} {note && <span>{note}</span>}
      </a>
    );
  };
  const direct = uses.filter(item => item.depth === 1);
  const indirect = uses.filter(item => item.depth > 1);
  return (
    <section class="proof-flow" aria-label={tx('论证依赖图', 'Argument dependencies')}>
      <header>
        <strong>{tx('论证依赖图', 'Argument dependencies')}</strong>
        {warning && <span>{tx('前提需复核', 'Recheck premises')}</span>}
      </header>
      <div class="flow-chain">
        {!!premises.length && (
          <div>
            <small>{tx('所用前提', 'Premises')}</small>
            {premises.map(node)}
          </div>
        )}
        <div>
          <small>{tx('本步', 'This step')}</small>
          <b>#{numbers.get(step.id)}</b>
        </div>
        {!!direct.length && (
          <div>
            <small>{tx('直接引用', 'Direct uses')}</small>
            {direct.map(item => node(item.step.id))}
          </div>
        )}
        {!!indirect.length && (
          <div>
            <small>{tx('间接依赖', 'Indirect uses')}</small>
            {indirect.map(item => node(item.step.id))}
          </div>
        )}
      </div>
      {(warning || challenged || step.supersededBy) && !!uses.length && (
        <p>
          {tx(
            `有 ${uses.length} 步后续推导需要复核。依赖关系由作者标注，异议不等于结论错误。`,
            `Steps to recheck: ${uses.length}. A challenge does not refute the dependent arguments.`,
          )}
        </p>
      )}
      {warning && !uses.length && (
        <p>
          {tx(
            '前提中有异议、旧版或已撤回的推导。沿编号回看原文，核对这一步是否仍成立。',
            'A premise is challenged, outdated or withdrawn. Follow its number to check whether this step still holds.',
          )}
        </p>
      )}
    </section>
  );
}
