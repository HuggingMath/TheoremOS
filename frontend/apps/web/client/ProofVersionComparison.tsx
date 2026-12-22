import { useMemo, useState } from 'preact/hooks';
import { proofAuthors, type TeamLemma } from '../communityTypes';
import { dependentLemmas, proofChanges } from './proofDelta';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Props = {
  lemma: TeamLemma;
  lemmas: TeamLemma[];
  language: 'zh' | 'en';
  choose?: (number: number) => void;
  initiallyOpen: boolean;
  base: number;
  onBase: (index: number) => void;
};

type ComparisonProps = Pick<Props, 'lemma' | 'language'> & {
  from: number;
  to: number;
  onBase?: Props['onBase'];
};

export function ProofDifference({ lemma, language, from, to, onBase }: ComparisonProps) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const versions = lemma.versions;
  const previous = versions[from - 1]!;
  const current = versions[to - 1]!;
  const changes = useMemo(() => proofChanges(previous.body, current.body), [previous.body, current.body]);
  const stamp = new Intl.DateTimeFormat(language, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const edition = (item: typeof current, number: number, side: 'before' | 'after') => (
    <section class="delta-edition" data-side={side}>
      <div class="delta-meta">
        <b>
          {side === 'before'
            ? tx('原稿', 'Earlier')
            : to === versions.length
              ? tx('当前稿', 'Current')
              : tx('修订稿', 'Revision')}{' '}
          · v{number}
        </b>
        <bdi>
          {proofAuthors(lemma, item)
            .map(person => person.name)
            .join(' · ')}
        </bdi>
        <time dateTime={item.createdAt}>{stamp.format(new Date(item.createdAt))}</time>
      </div>
      <div class="delta-prose">
        <Rich text={item.body} marks={side === 'before' ? changes.removed : changes.added} />
      </div>
    </section>
  );
  return (
    <>
      <div class="delta-controls">
        {onBase && versions.length > 2 && (
          <label>
            {tx('对照版本', 'Compare with')}
            <select value={String(from - 1)} onChange={event => onBase(Number(event.currentTarget.value))}>
              {versions.slice(0, -1).map((item, position) => (
                <option key={position} value={position}>
                  v{position + 1} ·{' '}
                  {proofAuthors(lemma, item)
                    .map(person => person.name)
                    .join(' · ')}
                </option>
              ))}
            </select>
          </label>
        )}
        <div class="delta-key" aria-live="polite">
          {changes.abbreviated ? (
            tx('改动较多，显示两版全文。', 'Large revision. Showing both texts in full.')
          ) : changes.unchanged ? (
            tx('两版正文相同。', 'Identical proof text.')
          ) : (
            <>
              {!!changes.removed.length && (
                <span data-side="before">
                  − {tx('删去', 'Removed')}
                  {changes.oldMath > 0 && tx(` · 公式 ${changes.oldMath}`, ` · Math ${changes.oldMath}`)}
                </span>
              )}
              {!!changes.added.length && (
                <span data-side="after">
                  + {tx('新增', 'Added')}
                  {changes.newMath > 0 && tx(` · 公式 ${changes.newMath}`, ` · Math ${changes.newMath}`)}
                </span>
              )}
            </>
          )}
        </div>
      </div>
      <div class="delta-pair">
        {edition(previous, from, 'before')}
        {edition(current, to, 'after')}
      </div>
    </>
  );
}

export function ProofVersionComparison({ lemma, lemmas, language, choose, initiallyOpen, base, onBase }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const versions = lemma.versions;
  const [expanded, setExpanded] = useState(initiallyOpen);
  const index = Math.min(base, versions.length - 2);
  const current = versions.at(-1)!;
  const downstream = dependentLemmas(lemmas, lemma.number);
  const rechecks = downstream.filter(item => item.recheck).length;
  return (
    <div class="proof-delta">
      <button type="button" class="delta-toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <Icon name="git-compare" />
        <b>{tx('对比证明', 'Compare proofs')}</b>
        <span>
          v{index + 1} → v{versions.length}
        </span>
        {!!rechecks && <span class="delta-count">{tx(`${rechecks} 条需重审`, `Recheck: ${rechecks}`)}</span>}
        <Icon name={expanded ? 'arrow-up' : 'arrow-down'} />
      </button>
      {expanded ? (
        <>
          <ProofDifference lemma={lemma} language={language} from={index + 1} to={versions.length} onBase={onBase} />
          {!!downstream.length && (
            <div class="delta-impact">
              <div class="delta-meta">
                <Icon name="git-branch" />
                <b>
                  {tx('下游引理', 'Dependent lemmas')} · {downstream.length}
                </b>
                <span>{tx('当前复核状态', 'Current review status')}</span>
              </div>
              <ul>
                {downstream.map(({ lemma: item, path, recheck }) => {
                  const review = item.versions.at(-1)?.reviews.at(-1);
                  const label = recheck
                    ? tx('需重审', 'Recheck')
                    : review?.verdict === 'confirmed'
                      ? tx('已复核', 'Reviewed')
                      : review?.verdict === 'changes'
                        ? tx('需修改', 'Needs revision')
                        : item.versions.length
                          ? tx('待复核', 'For review')
                          : tx('未提交', 'No proof');
                  const content = (
                    <>
                      <span class="delta-path">{path.map(number => 'L' + number).join(' → ')}</span>
                      <span>{item.title}</span>
                      <span class="delta-state">{label}</span>
                    </>
                  );
                  return (
                    <li key={item.number} data-recheck={recheck ? 'yes' : 'no'}>
                      {choose ? (
                        <button type="button" onClick={() => choose(item.number)}>
                          {content}
                          <Icon name="arrow-up-right" />
                        </button>
                      ) : (
                        <div>{content}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      ) : (
        <div class="delta-current">
          <b>
            {tx('证明', 'Proof')} v{versions.length} ·{' '}
            <bdi>
              {proofAuthors(lemma, current)
                .map(person => person.name)
                .join(' · ')}
            </bdi>
          </b>
          <div class="delta-prose">
            <Rich text={current.body} />
          </div>
        </div>
      )}
    </div>
  );
}
