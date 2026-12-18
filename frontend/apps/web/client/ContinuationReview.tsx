import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { LemmaRoute } from '../communityTypes';
import { comparePassages } from './proofDelta';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type ReviewAnchor = { step: number } | { sourceStep: number };

type Props = {
  source: LemmaRoute;
  revision: LemmaRoute;
  language: 'zh' | 'en';
  current: boolean;
  locked: boolean;
  viewer: string;
  ask: (anchor: ReviewAnchor) => void;
  discussion: (anchor: ReviewAnchor) => ComponentChildren;
};

export function ContinuationReview({ source, revision, language, current, locked, viewer, ask, discussion }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { rows, abbreviated } = useMemo(
    () => comparePassages(source.body, revision.body),
    [source.body, revision.body],
  );
  const [all, setAll] = useState(false);
  const modified = rows.filter(row => !row.changes.unchanged);
  const withQuestions = new Set(revision.challenges.map(issue => issue.step));
  const sourceQuestions = new Set(revision.challenges.map(issue => issue.sourceStep));
  const canHide = ({ before, after, changes }: (typeof rows)[number]) =>
    changes.unchanged && !!before && !!after && !withQuestions.has(after.step) && !sourceQuestions.has(before.step);
  const hidden = rows.filter(canHide).length;
  const showAll = all || !modified.length || !hidden;
  const canAsk = current && revision.author.id !== viewer && revision.challenges.length < 20;
  const additions = modified.filter(row => !row.before).length;
  const deletions = modified.filter(row => !row.after).length;
  const replacements = modified.length - additions - deletions;
  return (
    <section class="continuation-review" aria-label={tx('接续对照', 'Continuation comparison')}>
      <div class="revision-head">
        <strong>{tx('接续对照', 'Continuation comparison')}</strong>
        <span>
          {tx(
            '改写 ' + replacements + ' · 新增 ' + additions + ' · 删除 ' + deletions,
            replacements + ' revised · ' + additions + ' added · ' + deletions + ' removed',
          )}
        </span>
        {hidden > 0 && modified.length > 0 && (
          <button
            type="button"
            class="community-link"
            aria-expanded={showAll}
            disabled={locked}
            onClick={() => setAll(!showAll)}
          >
            {showAll
              ? tx('收起未改段落', 'Hide unchanged')
              : tx('展开未改的 ' + hidden + ' 段', 'Show unchanged (' + hidden + ')')}
          </button>
        )}
      </div>
      {abbreviated && (
        <p class="team-muted">
          {tx('部分改动较长，请核对完整段落。', 'Some edits are too long to highlight. Compare the full passages.')}
        </p>
      )}
      {rows.map((row, index) => {
        if (!showAll && canHide(row)) return null;
        const { before, after, changes } = row;
        const kind = changes.unchanged ? 'same' : !before ? 'add' : !after ? 'remove' : 'replace';
        return (
          <article
            key={index}
            class="revision-row"
            data-kind={kind}
            data-review-step={after?.step}
            data-review-source-step={before?.step}
            tabIndex={-1}
          >
            <div class="review-columns">
              {before && (
                <div class="revision-side" data-part="source">
                  <div class="revision-meta">
                    <span>
                      {tx('原路线', 'Original')} · R{source.number} §{before.step}
                    </span>
                    <bdi>{source.author.name}</bdi>
                  </div>
                  <div class="solution-route-prose">
                    <Rich text={before.text} marks={changes.removed} />
                  </div>
                </div>
              )}
              {after && (
                <div class="revision-side" data-part="revision">
                  <div class="revision-meta">
                    <span>
                      {tx('接续', 'Revision')} · R{revision.number} §{after.step}
                    </span>
                    <bdi>{revision.author.name}</bdi>
                  </div>
                  <div class="solution-route-prose">
                    <Rich text={after.text} marks={changes.added} />
                  </div>
                </div>
              )}
            </div>
            <div class="revision-actions">
              <span>
                {kind === 'same'
                  ? tx('原文保留', 'Unchanged')
                  : kind === 'add'
                    ? tx('新增段落', 'Added')
                    : kind === 'remove'
                      ? tx('原段已删除', 'Removed')
                      : tx('改写', 'Revised')}
                {(changes.oldMath > 0 || changes.newMath > 0) && tx(' · 涉及公式', ' · Formula edit')}
              </span>
              {!after && before && canAsk && (
                <button
                  type="button"
                  class="community-link"
                  disabled={locked}
                  onClick={() => ask({ sourceStep: before.step })}
                >
                  <Icon name="message-square" />
                  {tx('质疑删除', 'Question removal')} · R{source.number} §{before.step}
                </button>
              )}
              {after && canAsk && (
                <button
                  type="button"
                  class="community-link"
                  disabled={locked}
                  onClick={() => ask({ step: after.step })}
                >
                  <Icon name="message-square" />
                  {tx('质疑接续 §', 'Question §')}
                  {after.step}
                </button>
              )}
            </div>
            {before && sourceQuestions.has(before.step) && (
              <div class="passage-discussion source-discussion">{discussion({ sourceStep: before.step })}</div>
            )}
            {after && withQuestions.has(after.step) && (
              <div class="passage-discussion">{discussion({ step: after.step })}</div>
            )}
          </article>
        );
      })}
    </section>
  );
}
