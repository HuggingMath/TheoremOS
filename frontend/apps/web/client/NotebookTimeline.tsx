import { useState } from 'preact/hooks';
import { locale } from '../i18n';
import {
  linesOf,
  locateSteps,
  plainMath,
  lineReviews,
  reviewIssues,
  type Experiment,
  type LineReview,
  type Annotation,
  type Analysis,
  type Notebook,
  type StepAnchor,
  type Version,
} from './derivationNotebook';
import { Rich } from './richText';
import { hypothesisReview } from './theoremTools';
import { IntegerTrialPanel, trialScope, trialFinding } from './IntegerTrialPanel';
import type { Trial } from './integerTrial';
import { Icon } from './ui/Icon';
import { appealHistory } from './AppealPanel';

const tx = (zh: string, en: string) => (locale === 'zh' ? zh : en);
export const verdicts: Record<LineReview['verdict'], string> = {
  sound: tx('依据充分', 'Supported'),
  uncertain: tx('待澄清', 'Uncertain'),
  incorrect: tx('推断有误', 'Incorrect'),
  gap: tx('缺少依据', 'Gap'),
};
export const hypothesisLabels: Record<string, string> = {
  supported: tx('已有依据', 'Supported'),
  missing: tx('缺少依据', 'Missing'),
  contradicted: tx('条件冲突', 'Contradicted'),
  uncertain: tx('待核对', 'Uncertain'),
};
export const noteLabel = {
  question: tx('有疑问', 'Question'),
  verify: tx('待验证', 'To verify'),
  understood: tx('已理解', 'Understood'),
  insight: tx('突破', 'Breakthrough'),
};
const kinds = Object.keys(noteLabel) as Annotation['kind'][];
export function stepName(start: number, end: number) {
  if (start === end) return tx('第 ' + (start + 1) + ' 行', 'Line ' + (start + 1));
  return tx('第 ' + (start + 1) + '–' + (end + 1) + ' 行', 'Lines ' + (start + 1) + '–' + (end + 1));
}
export function AnnotationPanel({
  anchor,
  current,
  disabled,
  update,
}: {
  anchor: StepAnchor;
  current?: Annotation;
  disabled: boolean;
  update: (note?: Annotation) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  function write(kind: Annotation['kind'], body: string) {
    update({ ...anchor, id: current?.id ?? crypto.randomUUID(), time: Date.now(), kind, body });
  }
  return (
    <div class="nb-annotation" data-note={current?.kind}>
      <button
        class="nb-note-toggle"
        aria-expanded={expanded}
        disabled={disabled}
        onClick={() => setExpanded(!expanded)}
      >
        <Icon name="message-square" />
        {current ? noteLabel[current.kind] : tx('添加批注', 'Annotate')}
        {current?.body && !expanded && <span>{current.body}</span>}
        {expanded && <Icon name="x" />}
      </button>
      {expanded && (
        <div class="nb-note-editor">
          <div class="nb-options">
            {kinds.map(kind => (
              <button
                key={kind}
                disabled={disabled}
                aria-pressed={current?.kind === kind}
                onClick={() => write(kind, current?.body ?? '')}
              >
                {noteLabel[kind]}
              </button>
            ))}
            {current && (
              <button
                class="nb-note-delete"
                disabled={disabled}
                aria-label={tx('删除批注', 'Delete annotation')}
                onClick={() => {
                  update();
                  setExpanded(false);
                }}
              >
                <Icon name="trash-2" />
              </button>
            )}
          </div>
          <textarea
            rows={2}
            disabled={disabled}
            maxLength={4000}
            aria-label={tx('选行批注', 'Step annotation')}
            placeholder={tx('记下这一步的依据、疑问或发现', 'Record a justification, question or discovery')}
            value={current?.body ?? ''}
            onInput={e => write(current?.kind ?? 'question', e.currentTarget.value)}
          />
        </div>
      )}
    </div>
  );
}

const progressLabels = {
  gap: tx('卡点', 'Open question'),
  tried: tx('尝试与失败原因', 'Attempts and failures'),
  next: tx('下一步', 'Next step'),
};
type Moment = {
  time: number;
  title: string;
  body: string;
  annotation?: Annotation;
  experiment?: Experiment;
  active?: boolean;
  details?: string;
};
function moments(work: Notebook, labels: Record<Analysis, string>) {
  const items: Moment[] = [];
  const versions: Version[] = [work, ...work.versions];
  const current = new Map(work.annotations?.map(note => [note.id, note.time]));
  const seen = new Set<string>();
  for (const [i, version] of versions.entries()) {
    const previous = versions[i + 1];
    for (const annotation of version.annotations ?? []) {
      const key = annotation.id + ':' + annotation.time;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        time: annotation.time,
        title: noteLabel[annotation.kind],
        body: annotation.body,
        annotation,
        active: current.get(annotation.id) === annotation.time,
      });
    }
    const time = version.progressAt ?? version.time;
    if (!time) continue;
    if (
      !previous ||
      version.text !== previous.text ||
      version.problem !== previous.problem ||
      version.premiseCount !== previous.premiseCount ||
      version.problemGiven !== previous.problemGiven ||
      version.confirmed !== previous.confirmed
    ) {
      const title = previous ? tx('更新推导', 'Revised argument') : tx('开始研究', 'Started research');
      const steps = linesOf(version.text);
      items.push({
        time,
        title,
        body: tx(steps.length + ' 行推导', steps.length + ' steps'),
        details: [
          version.problemGiven && tx('题目栏已标为额外题设', 'Problem field marked as an additional given'),
          version.problem,
          version.premiseCount && stepName(0, version.premiseCount - 1) + ' · ' + tx('题设', 'Given'),
          steps.map(plainMath).join('\n'),
        ]
          .filter(Boolean)
          .join('\n\n'),
      });
    }
    for (const key of ['gap', 'tried', 'next'] as const) {
      if (version[key] && version[key] !== previous?.[key])
        items.push({ time, title: progressLabels[key], body: version[key] });
    }
  }
  for (const experiment of work.experiments ?? []) {
    items.push({
      time: experiment.time,
      title: tx('整数实验', 'Integer experiment'),
      body: trialFinding(experiment.result),
      experiment,
    });
  }
  for (const response of work.responses) {
    if (response.appeal) {
      items.push({
        time: response.time,
        title: tx('第 ' + response.appeal.step + ' 步复议', 'Reconsider step ' + response.appeal.step),
        body: response.question,
        details: appealHistory(response),
      });
      continue;
    }
    const report = hypothesisReview(response);
    if (report) {
      items.push({
        time: response.time,
        title: 'AI · ' + labels[response.kind],
        body: report.application,
        details: report.checks
          .map(check =>
            [
              response.citations[check.source]!.label,
              hypothesisLabels[check.status] + ' · ' + check.condition,
              check.basis,
              check.next,
            ].join('\n'),
          )
          .join('\n\n'),
      });
      continue;
    }
    const rows = lineReviews(response);
    const issues = rows && reviewIssues(rows);
    items.push({
      time: response.time,
      title: 'AI · ' + (response.wholeReview ? tx('整份证明检查', 'Full proof review') : labels[response.kind]),
      body: response.question,
      details: rows
        ? rows
            .map(row =>
              [
                stepName(row.index, row.index) +
                  ' · ' +
                  (issues?.affected.has(row.index) && row.verdict === 'sound'
                    ? tx('依赖待核查步骤', 'Depends on a disputed step')
                    : row.citation
                      ? tx('引用或表述建议', 'Citation or wording suggestion')
                      : verdicts[row.verdict]),
                row.basis,
                row.conditions,
                row.next,
              ].join('\n'),
            )
            .join('\n\n')
        : response.answer,
    });
  }
  return items.sort((a, b) => b.time - a.time);
}
const language = locale === 'zh' ? 'zh-CN' : 'en';
const day = new Intl.DateTimeFormat(language, { year: 'numeric', month: 'short', day: 'numeric' });
const clock = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit', hour12: false });
export function ResearchTimeline({
  work,
  disabled,
  ready,
  select,
  replay,
  record,
  labels,
  rebind,
}: {
  work: Notebook;
  disabled: boolean;
  ready: boolean;
  select: (start: number, end: number) => void;
  replay: (start: number, end: number, trial: Trial) => void;
  record: (entry: Experiment) => void;
  labels: Record<Analysis, string>;
  rebind: (id: string) => void;
}) {
  const [filter, setFilter] = useState('all');
  const [detached, setDetached] = useState<Experiment>();
  const [limit, setLimit] = useState(24);
  const lines = linesOf(work.text);
  const selected = stepName(work.start, work.end);
  const occupied = work.annotations?.some(note => {
    const range = locateSteps(lines, note);
    return range?.start === work.start && range.end === work.end;
  });
  const entries = moments(work, labels).filter(item => {
    if (filter === 'all') return true;
    if (filter === 'experiment') return !!item.experiment;
    if (!item.annotation || !item.active) return false;
    if (filter === 'open') return ['question', 'verify'].includes(item.annotation.kind);
    return item.annotation.kind === 'insight';
  });
  return (
    <div class="nb-chronicle">
      <div class="nb-chronicle-top">
        <h2>{tx('研究时间线', 'Research timeline')}</h2>
        <div class="nb-options">
          {(
            [
              ['all', tx('全部', 'All')],
              ['open', tx('待跟进', 'Open')],
              ['experiment', tx('实验', 'Experiments')],
              ['insight', noteLabel.insight],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              aria-pressed={filter === key}
              onClick={() => {
                setFilter(key);
                setLimit(24);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {!entries.length && (
        <p class="nb-time-empty">
          {filter === 'all'
            ? tx('保存推导或添加批注后，在这里回顾进展。', 'Save your work or annotate a step to start the timeline.')
            : tx('没有符合条件的记录。', 'No matching entries.')}
        </p>
      )}
      {entries.slice(0, limit).map(({ time, title, body, details, annotation, active, experiment }, i) => {
        const anchor = experiment ?? (active ? annotation : undefined);
        const range = anchor && locateSteps(lines, anchor);
        const date = day.format(time);
        return (
          <div key={[time, title, annotation?.id, i].join('-')}>
            {(!i || date !== day.format(entries[i - 1]!.time)) && <h3>{date}</h3>}
            <article class="nb-moment" data-note={annotation?.kind}>
              <div class="nb-moment-header">
                <time>{clock.format(time)}</time>
                <strong>{title}</strong>
                {annotation && !active && <small>{tx('历史批注', 'Earlier note')}</small>}
                {range && ready && (
                  <button disabled={disabled} onClick={() => select(range.start, range.end)}>
                    <Icon name="locate-fixed" />
                    {stepName(range.start, range.end)}
                  </button>
                )}
              </div>
              {experiment && (
                <div class="nb-experiment-event">
                  <div>
                    <Rich
                      text={[experiment.trial.assumption, experiment.trial.conclusion]
                        .filter(Boolean)
                        .map(plainMath)
                        .join(' ⇒ ')}
                    />
                  </div>
                  <small>{trialScope(experiment.trial)}</small>
                  <button
                    disabled={disabled}
                    onClick={() => {
                      if (ready && range) return replay(range.start, range.end, experiment.trial);
                      setDetached(detached === experiment ? undefined : experiment);
                    }}
                  >
                    {detached === experiment ? tx('收起', 'Close') : tx('复算', 'Replay')}
                  </button>
                  <details>
                    <summary>
                      {range
                        ? tx('当时的步骤', 'Original steps')
                        : tx('原步骤已改动，查看原文', 'Steps changed · show original')}
                    </summary>
                    {linesOf(experiment.quote).map((line, index) => (
                      <div key={index}>
                        <Rich text={plainMath(line)} />
                      </div>
                    ))}
                  </details>
                </div>
              )}
              {body && (
                <p>
                  <Rich text={body} />
                </p>
              )}
              {experiment && detached === experiment && (
                <IntegerTrialPanel
                  initial={experiment.trial}
                  replay
                  anchor={{ start: experiment.start, quote: experiment.quote }}
                  history={work.experiments ?? []}
                  disabled={disabled}
                  record={record}
                />
              )}
              {annotation && (
                <div class="nb-excerpt">
                  {linesOf(annotation.quote).map((line, index) => (
                    <div key={index}>
                      <Rich text={plainMath(line)} />
                    </div>
                  ))}
                </div>
              )}
              {annotation && active && !range && (
                <div class="nb-options">
                  <small>{tx('原步骤已改动', 'Step changed')}</small>
                  {ready &&
                    (occupied ? (
                      <small>{tx('请先选择没有批注的行', 'Select an unannotated step first')}</small>
                    ) : (
                      <button disabled={disabled} onClick={() => rebind(annotation.id)}>
                        {tx('关联到', 'Link to ')}
                        {selected}
                      </button>
                    ))}
                </div>
              )}
              {details && (
                <details>
                  <summary>{tx('展开内容', 'Show details')}</summary>
                  <div class="nb-moment-content">
                    <Rich text={details} />
                  </div>
                </details>
              )}
            </article>
          </div>
        );
      })}
      {entries.length > limit && (
        <button onClick={() => setLimit(limit + 24)}>{tx('查看更早记录', 'Earlier entries')}</button>
      )}
    </div>
  );
}
