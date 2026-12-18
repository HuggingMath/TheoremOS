import type { ProofStep } from '../communityTypes';
import { branchResponses, directionName } from './gapChecks';
import type { ProofGap } from './paperDiscussions';
import { Rich } from './richText';
import { Icon } from './ui/Icon';

type BranchProps = {
  language: 'zh' | 'en';
  base: string;
  numbers: Map<string, number>;
  branches?: ProofGap[];
  parent: ProofStep;
  compact?: boolean;
};

export function ReviewBranches({ language, base, numbers, branches, parent, compact }: BranchProps) {
  if (!branches?.length) return null;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const caption = tx('研究分支', 'Research branches');
  const links = (
    <nav class="review-roads" aria-label={caption}>
      {branches.map(gap => {
        const { step } = gap;
        const branch = step.reviewBranch!;
        const { count, confirmed, latest } = branchResponses(gap);
        const older = parent.supersededBy || parent.check?.id !== branch.checkId;
        const replyLink = (result: ProofStep, label: string) => (
          <a href={base + '@' + result.id}>
            {label} · <bdi>{result.author.name}</bdi> #{numbers.get(result.id)} <Icon name="arrow-up-right" />
          </a>
        );
        return (
          <div class="review-road" key={step.id} data-confirmed={!!confirmed}>
            <a class="road-title" href={base + '@gap-' + step.id}>
              <span>
                {older && tx('历史复核 · ', 'Earlier review · ')}
                {tx('条件 ', 'Condition ')}
                {branch.condition + 1} · {directionName(branch.direction, language)}
              </span>
              <strong>
                <Rich text={step.title!} inline /> <Icon name="arrow-up-right" />
              </strong>
            </a>
            <div class="road-progress">
              <span>
                {count
                  ? tx(count + ' 条回应', count + (count === 1 ? ' reply' : ' replies'))
                  : tx('等待首条回应', 'Awaiting first reply')}
              </span>
              {confirmed && replyLink(confirmed, tx('提出者已确认', 'Confirmed by questioner'))}
              {latest && latest !== confirmed && replyLink(latest, tx('最新回应', 'Latest reply'))}
            </div>
          </div>
        );
      })}
    </nav>
  );
  return compact ? (
    <details class="review-summary">
      <summary>
        <Icon name="git-branch" /> {caption} · {branches.length}
      </summary>
      {links}
    </details>
  ) : (
    links
  );
}
