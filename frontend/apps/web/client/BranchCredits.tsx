import { branchCitationLimit, type branchSources, type ProofStep } from '../communityTypes';
import { directionName } from './gapChecks';
import { reviewLink } from './proofReviews';
import { researcherLink } from './ResearchProfile';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type Context = {
  language: 'zh' | 'en';
  base: string;
  numbers: ReadonlyMap<string, number>;
};

function Credit({ step }: { step: ProofStep }) {
  const byline = (person: ProofStep['author']) => (
    <a href={researcherLink(person.id)}>
      <bdi>{person.name}</bdi>
    </a>
  );
  return (
    <>
      {byline(step.author)}
      {step.joint && <> · {byline(step.joint.coauthor)}</>}
    </>
  );
}

export function BranchPicker({
  language,
  numbers,
  options,
  selected,
  change,
}: Omit<Context, 'base'> & {
  options: ReturnType<typeof branchSources>;
  selected: string[];
  change: (ids: string[]) => void;
}) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  if (!options.length && !selected.length) return null;
  const missing = selected.filter(id => !options.some(item => item.reply.id === id));
  return (
    <details class="merge-picker" open={selected.length > 0}>
      <summary>
        <Icon name="git-branch" /> {tx('引用分支回应', 'Cite branch replies')}{' '}
        <span>
          {selected.length} / {options.length}
        </span>
      </summary>
      <p>
        {tx(
          '勾选本次修订用到的回应，并在修订说明里写明用途。引用保留原版署名，推导前提需另行选择。',
          'Select the replies you used and describe their role in the revision note. Credit stays with the cited edition. Select premises separately.',
        )}
      </p>
      {missing.length > 0 && (
        <div role="alert">
          {tx('回应已更新或撤回。', 'A reply changed or was withdrawn.')}{' '}
          <button
            type="button"
            class="community-link"
            onClick={() => change(selected.filter(id => !missing.includes(id)))}
          >
            {tx('移除失效引用', 'Remove unavailable citations')}
          </button>
        </div>
      )}
      {options.map(({ branch, reply, confirmed }) => {
        const checked = selected.includes(reply.id);
        const route = branch.reviewBranch!;
        return (
          <div class="merge-option" key={reply.id} data-selected={checked}>
            <label>
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && selected.length >= branchCitationLimit}
                onChange={event =>
                  change(event.currentTarget.checked ? [...selected, reply.id] : selected.filter(id => id !== reply.id))
                }
              />
              <span>
                <strong>
                  <bdi>{reply.author.name}</bdi>
                  {reply.joint && (
                    <>
                      {' '}
                      · <bdi>{reply.joint.coauthor.name}</bdi>
                    </>
                  )}{' '}
                  #{numbers.get(reply.id)}
                </strong>
                <span>
                  {directionName(route.direction, language)}
                  {confirmed && tx(' · 提出者已确认', ' · Confirmed by questioner')}
                </span>
                <span>
                  <Rich inline text={branch.title!} />
                </span>
              </span>
            </label>
            <details>
              <summary>{tx('阅读回应', 'Read reply')}</summary>
              <div class="research-prose">
                <Rich text={reply.body} />
              </div>
            </details>
          </div>
        );
      })}
      {selected.length >= branchCitationLimit && (
        <small role="status">
          {tx(
            '每版最多引用 ' + branchCitationLimit + ' 条回应。',
            'Select up to ' + branchCitationLimit + ' replies per revision.',
          )}
        </small>
      )}
    </details>
  );
}

export function BranchCredits({
  step,
  byId,
  language,
  base,
  numbers,
}: Context & { step: ProofStep; byId: ReadonlyMap<string, ProofStep> }) {
  if (!step.body || !step.branchCitations?.length) return null;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  return (
    <section class="merge-credits" aria-label={tx('分支贡献', 'Branch contributions')}>
      <div class="merge-caption">
        <Icon name="git-branch" />
        <strong>{tx('本版引用', 'Cited in this revision')}</strong>
        <span>{step.branchCitations.length}</span>
      </div>
      {step.branchCitations.map(id => {
        const reply = byId.get(id);
        const branch = reply?.parentId ? byId.get(reply.parentId) : undefined;
        const latest = reply?.supersededBy ? byId.get(reply.supersededBy) : undefined;
        return (
          <div class="merge-credit" key={id}>
            <div class="merge-byline">
              {reply?.body ? (
                <>
                  <Credit step={reply} />
                  <a class="merge-source" href={base + '@' + reply.id}>
                    {tx('回应', 'Reply')} #{numbers.get(reply.id)} <Icon name="arrow-up-right" />
                  </a>
                  {latest?.body && (
                    <a href={base + '@' + latest.id}>
                      {tx('已有新版', 'Newer reply')} #{numbers.get(latest.id)}
                    </a>
                  )}
                </>
              ) : (
                <span>{tx('所引回应已撤回', 'Cited reply withdrawn')}</span>
              )}
            </div>
            {branch?.body && branch.reviewBranch ? (
              <div class="merge-branch">
                <a href={base + '@gap-' + branch.id}>
                  {directionName(branch.reviewBranch.direction, language)} · <Rich text={branch.title!} inline />
                </a>
                <span>
                  {tx('提出者：', 'Asked by ')}
                  <Credit step={branch} />
                </span>
              </div>
            ) : (
              <span>{tx('来源分支已撤回', 'Source branch withdrawn')}</span>
            )}
          </div>
        );
      })}
    </section>
  );
}

export function CitingRevisions({ language, base, numbers, versions }: Context & { versions: ProofStep[] }) {
  if (!versions.length) return null;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  return (
    <nav class="merge-return" aria-label={tx('引用记录', 'Citation history')}>
      <strong>
        <Icon name="git-branch" /> {tx('引用此分支的修订', 'Revisions citing this branch')}
      </strong>
      {versions.map(version => (
        <a key={version.id} href={reviewLink(base, 'all', version.id)}>
          <bdi>{version.author.name}</bdi> #{numbers.get(version.id)} ·{' '}
          {version.supersededBy ? tx('历史版本', 'Past version') : tx('当前版本', 'Current version')} ↗
        </a>
      ))}
    </nav>
  );
}
