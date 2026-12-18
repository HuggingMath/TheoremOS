import type { ComponentProps } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ProofStep } from '../communityTypes';
import type { ProofCall } from './PublicProofRoom';
import { BulletinControls, BulletinChanges, useBulletinArchive } from './BulletinArchive';
import { bulletinBookmarkKey } from './bulletinBookmark';
import { bulletinVersion, compileBulletin, type Bulletin } from './bulletinModel';
import { routeEvidence } from './consensusModel';
import type { OpenProblem } from './openProblems';
import type { ProofConsensus } from './ProofConsensus';
import { ProofExportTools } from './ProofExportTools';
import { bulletinEditionLink, bulletinLink, consensusLink, timelineLink, type BulletinView } from './proofReviews';
import { Rich } from './richText';

type Props = ComponentProps<typeof ProofConsensus> & {
  view: BulletinView;
  problem: OpenProblem;
  call: ProofCall;
  signed: boolean;
  proofOwner?: string;
  steps: ProofStep[];
};

export function ProofBulletin({
  call,
  signed,
  proofOwner,
  steps,
  language,
  base,
  problem,
  view,
  id,
  branches,
  graph,
  gaps,
  findPaper,
  numbers,
  source,
  draft,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const number = (key: string) => `#${numbers.get(key) ?? '?'}`;
  const { period } = view;
  const evidence = useMemo(
    () => routeEvidence(branches, graph, gaps, findPaper, id),
    [branches, graph, gaps, findPaper, id],
  );
  const root = id ?? evidence.route?.id;
  const archive = useBulletinArchive({ root, problem: problem.id, call, view, steps, findPaper, base, language });
  const selected = view.archive ? archive.selected : evidence;
  const bulletin = useMemo(() => {
    if (!selected) return;
    const result = compileBulletin(selected, period, base, language);
    if (result && view.archive) result.href = bulletinEditionLink(base, result.id, period, view.archive);
    return result;
  }, [selected, period, base, language, view.archive]);
  const [stamp, setStamp] = useState<{ bulletin: Bulletin; version?: string }>();
  useEffect(() => {
    if (!bulletin) return;
    let active = true;
    const save = (version?: string) => {
      if (active) setStamp({ bulletin, version });
    };
    void bulletinVersion(bulletin).then(save, () => save());
    return () => {
      active = false;
    };
  }, [bulletin]);
  const heading = tx('研究进展公报', 'Progress bulletin');
  if (view.archive && !bulletin)
    return (
      <section class="proof-manuscript">
        <h2>{heading}</h2>
        <p role="status">
          {archive.failed
            ? tx(
                '无法读取该期公报。记录可能已撤回或链接无效。',
                'This edition is unavailable. Records may have been withdrawn or the link may be invalid.',
              )
            : tx('正在读取归档原文…', 'Loading archived text…')}
        </p>
        <a href={bulletinLink(base, root, period)}>{tx('查看最新公报', 'View live bulletin')} →</a>
      </section>
    );
  if (!bulletin)
    return (
      <section class="proof-manuscript">
        <h2>{heading}</h2>
        <p role="status">
          {id
            ? tx('这条路线已撤回或不存在。', 'This approach is unavailable.')
            : tx('还没有可汇编的公开研究路线。', 'No public approaches to summarize yet.')}
        </p>
        <a href={evidence.routes.length ? bulletinLink(base) : base}>
          {evidence.routes.length ? tx('其他路线', 'Other approaches') : tx('回到问题', 'Back to problem')}
        </a>
      </section>
    );
  const ready = stamp?.bulletin === bulletin;
  const version = ready ? stamp.version : undefined;
  const lead = bulletin.sections[2].entries[0];
  const render = (entry: Bulletin['sections'][number]['entries'][number]) => (
    <article class="bulletin-entry" key={entry.href}>
      <div class="ms-credit">
        <a href={entry.href}>
          {entry.label} · {number(entry.id)} →
        </a>
        <bdi>{entry.author.name}</bdi>
        <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toISOString().slice(0, 10)}</time>
        {entry.root !== bulletin.id && (
          <a href={bulletinLink(base, entry.root, period)}>
            {tx('来自路线', 'From approach')} {number(entry.root)}
          </a>
        )}
        {entry.gapId && (
          <a href={`${base}@gap-${entry.gapId}`}>
            {tx('对应缺口', 'Related gap')} {number(entry.gapId)}
          </a>
        )}
      </div>
      <div class="research-prose">
        <Rich text={entry.body} />
      </div>
      {entry.context && (
        <div class="bulletin-context">
          <Rich text={entry.context} />
        </div>
      )}
      {source(entry)}
      {!!entry.affected?.length && (
        <div class="ms-notice">
          {tx('受影响的推导', 'Downstream steps')} · {entry.affected.map(number).join(' · ')}
        </div>
      )}
    </article>
  );
  return (
    <article class="proof-manuscript proof-notes evidence-page bulletin">
      <header class="ms-cover">
        <div class="ms-line">
          <strong>
            {heading}{' / '}{tx('路线', 'Approach')} {number(bulletin.id)}
          </strong>
          <span>
            {bulletin.start} — {bulletin.end} UTC
          </span>
        </div>
        <h2>
          <Rich text={bulletin.title} inline />
        </h2>
        <div class="ms-line">
          {evidence.routes.length > 1 && (
            <select
              aria-label={tx('切换研究路线', 'Select approach')}
              value={bulletin.id}
              onChange={event => {
                location.hash = bulletinLink(base, event.currentTarget.value, period);
              }}
            >
              {evidence.routes.map(route => (
                <option key={route.id} value={route.id}>
                  {number(route.id)} · {route.title}
                </option>
              ))}
            </select>
          )}
          <nav class="ms-tools" aria-label={tx('公报时段', 'Bulletin period')}>
            {(['7', '30', 'all'] as const).map(value => (
              <a
                key={value}
                href={bulletinEditionLink(base, bulletin.id, value, view.archive, view.from)}
                aria-current={value === period ? 'page' : undefined}
              >
                {value === 'all' ? tx('全部', 'All') : tx(`${value} 天`, `${value} days`)}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <BulletinControls
        {...{ archive, base, view, language, signed }}
        root={bulletin.id}
        storageKey={bulletinBookmarkKey(problem.id, bulletin.id, signed, proofOwner)}
      />
      <div class="bulletin-layout">
        <aside>
          {draft && <a href={draft}>{tx('继续编辑草稿', 'Resume draft')}</a>}
          {lead && (
            <div class="bulletin-lead">
              <strong>
                {tx('优先核查', 'Priority gap')} · {number(lead.id)}
              </strong>
              <div class="research-prose">
                <Rich text={lead.body} />
              </div>
              <a href={lead.href}>{tx('查看缺口讨论', 'Read discussion')} →</a>
            </div>
          )}
          <div class="ms-tools">
            <a href={consensusLink(base, bulletin.id)}>{tx('共识与分歧', 'Evidence and disputes')}</a>
            <a href={timelineLink(base, undefined, bulletin.id)}>{tx('完整时间线', 'Full timeline')}</a>
          </div>
          <p class="ms-notice">
            {tx(
              '时段截至本路线及所引前提的最新收录日期。异议与缺口不限时段。同行意见与确认不代表证明成立或通过 Lean 核验。',
              'Periods end on the latest included date for this approach and its premises. Open issues span all dates. Reviews and confirmations do not establish proof or Lean verification.',
            )}
          </p>
          <div class="bulletin-citation">
            {version && (
              <span>
                {tx('版本', 'Version')} · {version}
              </span>
            )}
            <p class="ms-notice">
              {view.archive
                ? tx(
                    '引用指向本期归档。文中的讨论链接通往公开原帖。',
                    'Citations open this archive. Discussion links lead to the public posts.',
                  )
                : tx(
                    '实时公报随讨论更新。归档后可引用当期原文。',
                    'The live bulletin updates with discussion. Archive it to cite this edition.',
                  )}
            </p>
            {ready && !version && (
              <p role="status">
                {tx('无法核对版本，请下载留存。', 'Version unavailable. Download a copy for your records.')}
              </p>
            )}
            {ready && (
              <ProofExportTools
                key={version ?? bulletin.href}
                bulletin={bulletin}
                version={version}
                problem={problem}
                language={language}
              />
            )}
          </div>
        </aside>
        <div class="ms-text note-page" key={bulletin.href}>
          {view.version && (!version || view.version !== version) && (
            <p class="bulletin-alert" role="status">
              {version && view.archive
                ? tx(
                    '当前归档的排版或内容与所引版本有变化，请对照下载件核查。',
                    'The rendered archive differs from the cited version. Check the downloaded copy.',
                  )
                : version
                  ? tx(
                      '当前内容与引用版本不同。下方展示最新记录，原文请查阅当时的下载件。',
                      'This differs from the cited edition. Current records are shown. Consult the original download for the cited text.',
                    )
                  : ready
                    ? tx('无法核对引用版本。', 'Unable to check the citation.')
                    : tx('正在核对引用版本…', 'Checking citation…')}
            </p>
          )}
          {view.from && selected && (
            <BulletinChanges
              {...{ archive, base, language, view, selected, number }}
              root={bulletin.id}
              title={bulletin.title}
              problem={problem.title[language]}
            />
          )}
          {bulletin.sections.map(({ label, entries }) => (
            <section key={label}>
              <h3>
                {label} <span>{entries.length}</span>
              </h3>
              {!entries.length && <p class="ms-notice">{tx('暂无相关记录。', 'No matching records.')}</p>}
              {entries.slice(0, 2).map(render)}
              {entries.length > 2 && (
                <details>
                  <summary>
                    {tx(`展开其余 ${entries.length - 2} 条`, `Show remaining ${entries.length - 2} entries`)}
                  </summary>
                  {entries.slice(2).map(render)}
                </details>
              )}
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
