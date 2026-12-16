import { fields } from './openProblems';
import { graphProblems, implicationGraph, proposition } from './researchGraph';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = { language: 'zh' | 'en'; problemId: string; refute: boolean };

export function ResearchMap({ language, problemId, refute }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const focus = graphProblems.find(item => item.id === problemId);
  if (!focus)
    return (
      <p class="community-empty" role="status">
        {tx('图谱暂未收录该问题。', 'No implications recorded for this problem.')}{' '}
        <a href="#research-map">{tx('返回图谱', 'Back to map')}</a>
      </p>
    );
  const { levels, edges, affected, steps } = implicationGraph(focus, refute);
  const nodes = levels.flat();
  const letter = (item: typeof focus) => String.fromCharCode(65 + nodes.indexOf(item));
  const href = (id: string, negative = refute) => `#research-map-${id}${negative ? '@contra' : ''}`;
  const label = tx('问题依赖图谱', 'Implication map');
  return (
    <section class="research-map">
      <h2>{label}</h2>
      <div class="map-controls">
        <select
          aria-label={tx('选定命题', 'Selected proposition')}
          value={focus.id}
          onChange={event => {
            location.hash = href(event.currentTarget.value);
          }}
        >
          {Object.entries(fields).map(([field, title]) => {
            const options = graphProblems.filter(item => item.field === field);
            return (
              options.length > 0 && (
                <optgroup key={field} label={title[language]}>
                  {options.map(item => (
                    <option key={item.id} value={item.id}>
                      {proposition(item)[language]}
                    </option>
                  ))}
                </optgroup>
              )
            );
          })}
        </select>
        <nav aria-label={tx('推演假设', 'Hypothesis')}>
          <a href={href(focus.id, false)} aria-current={!refute ? 'page' : undefined}>
            {tx('若成立', 'If true')}
          </a>
          <a href={href(focus.id, true)} aria-current={refute ? 'page' : undefined}>
            {tx('若不成立', 'If false')}
          </a>
        </nav>
      </div>
      <figure class="map-figure" aria-label={label}>
        {levels.map((level, depth) => {
          const next = levels[depth + 1];
          return (
            <div key={depth}>
              <div class="map-level">
                {level.map(item => (
                  <a
                    key={item.id}
                    href={href(item.id)}
                    aria-current={item === focus ? 'location' : undefined}
                    class={affected.has(item) ? 'is-affected' : ''}
                  >
                    <b>{letter(item)}</b>
                    <span>{proposition(item)[language]}</span>
                  </a>
                ))}
              </div>
              {next && (
                <div class="map-wires" aria-hidden="true">
                  <svg viewBox="0 0 100 34" preserveAspectRatio="none">
                    {edges
                      .filter(edge => level.includes(edge.from) && next.includes(edge.to))
                      .map(edge => {
                        const start = ((level.indexOf(edge.from) + 0.5) * 100) / level.length;
                        const end = ((next.indexOf(edge.to) + 0.5) * 100) / next.length;
                        return (
                          <path
                            key={`${edge.from.id}:${edge.to.id}`}
                            class={steps.includes(edge) ? 'is-affected' : ''}
                            vector-effect="non-scaling-stroke"
                            d={`M${start} 0 C${start} 20 ${end} 14 ${end} 34`}
                          />
                        );
                      })}
                  </svg>
                  {next.map((item, index) => (
                    <i
                      key={item.id}
                      style={{ left: `${((index + 0.5) * 100) / next.length}%` }}
                      class={steps.some(edge => edge.to === item) ? 'is-affected' : ''}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
        <figcaption>
          {tx('↓ 逻辑蕴含 · 命题均为开放问题', '↓ Logical implication · All propositions remain open')}
        </figcaption>
      </figure>
      <div class="map-focus">
        <a href={`#research-open-${focus.id}`}>
          <b>{letter(focus)}</b> {proposition(focus)[language]} <Icon name="arrow-right" />
        </a>
        <div class="research-prose">
          <Rich text={focus.gap[language]} />
        </div>
      </div>
      <h3 aria-live="polite">
        {refute ? tx('由逆否命题排除', 'Ruled out by contraposition') : tx('可推出的命题', 'Implied propositions')} ·{' '}
        {affected.size - 1}
      </h3>
      {!steps.length && (
        <p class="lesson-meta">
          {tx('当前图谱在这个方向上没有已收录的推论。', 'No implications recorded in this direction.')}
        </p>
      )}
      {steps.map(edge => {
        const target = refute ? edge.from : edge.to;
        const formula = refute
          ? `¬${letter(edge.to)} ⇒ ¬${letter(edge.from)}`
          : `${letter(edge.from)} ⇒ ${letter(edge.to)}`;
        return (
          <section class="map-step" key={`${edge.from.id}:${edge.to.id}`}>
            <h4>
              <span>{formula}</span> <a href={`#research-open-${target.id}`}>{proposition(target)[language]}</a>
            </h4>
            <div class="research-prose">
              <Rich text={edge.reason[language]} />
            </div>
            <a class="map-source" href={edge.source.url} target="_blank" rel="noopener noreferrer">
              {tx('相关文献：', 'Reference: ')}
              {edge.source.title}
            </a>
          </section>
        );
      })}
    </section>
  );
}
