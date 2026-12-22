import { useEffect, useState } from 'preact/hooks';
import type { ResearchProjectSummary } from '../researchProjectTypes';
import { loginHref } from '../shared';
import { base, enc, ErrorBox, tx, useMutation, type Item } from './researchShared';
import { Icon } from './ui/Icon';

type StarState = { starred: boolean; starCount: number };

export function ProjectStar({
  project,
  authenticated,
  refresh,
}: {
  project: ResearchProjectSummary;
  authenticated: boolean;
  refresh: () => void;
}) {
  const { id, title, starred = false, starCount = 0 } = project;
  const [saved, setSaved] = useState({ starred, starCount });
  useEffect(() => setSaved({ starred, starCount }), [id, starred, starCount]);
  const action = useMutation();
  const label = saved.starred ? tx('取消加星', 'Unstar') : tx('加星', 'Star');
  if (!authenticated)
    return (
      <a
        class="project-star"
        href={loginHref(location.pathname + location.search + location.hash)}
        title={tx('登录后加星', 'Sign in to star')}
        aria-label={tx('登录后加星', 'Sign in to star') + ' · ' + title}
      >
        <Icon name="star" />
        {saved.starCount}
      </a>
    );
  return (
    <div>
      <button
        type="button"
        class="project-star"
        title={label}
        aria-label={label + ' · ' + title}
        aria-pressed={saved.starred}
        disabled={action.busy}
        onClick={() =>
          void action.run<Item<StarState>>(
            'PUT',
            base + '/theorems/' + enc(id) + '/star',
            { starred: !saved.starred },
            result => {
              setSaved(result.item);
              refresh();
            },
          )
        }
      >
        <Icon name="star" />
        {saved.starCount}
      </button>
      <ErrorBox message={action.error} />
    </div>
  );
}
