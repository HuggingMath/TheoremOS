import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import type { ResearchEntry } from '../../trajectory';
import { observedTime } from '../collaborationUi';
import { entryTitle, type ResearchProgress } from '../researchTrail';
import { ChatMessageContent } from './ChatMessageContent';
import { Icon } from './Icon';

const summary = (entry: ResearchEntry) => [entry.file, entry.text].filter(Boolean).join(' · ');
const isReport = (entry: ResearchEntry) => entry.kind === 'update' || entry.kind === 'plan';

export function ChatResearch({ progress, onOpen }: { progress: ResearchProgress; onOpen(): void }) {
  const { latest, report, check, partial } = progress;
  const entry = report ?? latest;
  return (
    <section class="chat-research" data-chat-research aria-label={t('研究进展')}>
      <header>
        <strong>{entry ? entryTitle(entry) : t('研究进展')}</strong>
        {entry && <time dateTime={entry.at}>{observedTime(entry.at)}</time>}
        <button type="button" class="text-button" data-open-research onClick={onOpen}>
          <Icon name="network" />
          {t('打开路线图')}
        </button>
      </header>
      {entry ? (
        isReport(entry) && entry.text ? (
          <ChatMessageContent text={entry.text} />
        ) : (
          <p>{summary(entry)}</p>
        )
      ) : (
        <p>{t('暂时没有可展开的研究记录。')}</p>
      )}
      {check && check !== entry && (
        <div class="research-check-line" data-result={check.result}>
          <Icon name={check.result === 'passed' ? 'circle-check' : 'circle-alert'} />
          <span>{entryTitle(check)}</span>
          <time dateTime={check.at}>{observedTime(check.at)}</time>
        </div>
      )}
      {partial && <small>{t('仅展示部分研究记录，时间以保存记录为准。')}</small>}
    </section>
  );
}

type LiveResearchProps = {
  progress: ResearchProgress;
  goal?: string;
  onGuide?(context: string): void;
};

export function LiveResearch({ progress, goal, onGuide }: LiveResearchProps) {
  const { entries, turn, partial } = progress;
  const [filter, setFilter] = useState<'all' | 'report' | 'check'>('all');
  const [selected, select] = useState<number>();
  const [limit, setLimit] = useState(5);
  const reports = entries.filter(isReport);
  const checks = entries.filter(entry => entry.kind === 'check');
  const groups = [
    ['all', t('全部'), entries],
    ['report', t('思路与计划'), reports],
    ['check', t('Lean 检查'), checks],
  ] as const;
  const records = filter === 'check' ? checks : filter === 'report' ? reports : entries;
  const visible = records
    .filter((entry, index) => index >= records.length - limit || entry.sequence === selected)
    .reverse();
  return (
    <section class="live-research" data-live-research aria-label={t('研究轨迹')}>
      {goal && (
        <details class="research-goal">
          <summary>
            <span>{t('原始目标')}</span>
            <strong>{goal}</strong>
          </summary>
          <ChatMessageContent text={goal} />
        </details>
      )}
      <header>
        <h3>{t('研究轨迹')}</h3>
        {turn && <time dateTime={turn.at}>{t('第 {0} 轮开始于 {1}', turn.details!.turn!, observedTime(turn.at))}</time>}
      </header>
      {partial && <small>{t('仅展示部分研究记录，时间以保存记录为准。')}</small>}
      {entries.length > 0 && (
        <div class="research-filters" role="group" aria-label={t('筛选研究记录')}>
          {groups.map(([key, title, items]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => {
                if (filter === key) return;
                setFilter(key);
                select(undefined);
                setLimit(5);
              }}
            >
              {title} <span>{items.length}</span>
            </button>
          ))}
        </div>
      )}
      {!visible.length && <p class="research-empty">{t('暂时没有可展开的研究记录。')}</p>}
      <ol>
        {visible.map(entry => {
          const expanded = selected === entry.sequence;
          const text = summary(entry);
          const title = entryTitle(entry);
          const context = [`${title} · #${entry.sequence}`, entry.workerId, entry.at, text.slice(0, 240)]
            .filter(Boolean)
            .join(' · ');
          return (
            <li key={entry.sequence} data-result={entry.result} data-kind={entry.kind}>
              <button
                type="button"
                class="research-node"
                data-live-entry={entry.sequence}
                aria-expanded={expanded}
                onClick={() => select(expanded ? undefined : entry.sequence)}
              >
                <span class="research-node-head">
                  <strong>{title}</strong>
                  <span translate={false}>{entry.workerId}</span>
                  <time dateTime={entry.at}>{observedTime(entry.at)}</time>
                  <Icon name={expanded ? 'chevron-up' : 'chevron-down'} />
                </span>
                {!expanded && text && <span class="research-preview">{text}</span>}
              </button>
              {expanded && (
                <div class="research-evidence">
                  {entry.file && <code translate={false}>{entry.file}</code>}
                  {entry.text &&
                    (isReport(entry) ? (
                      <ChatMessageContent text={entry.text} />
                    ) : (
                      <pre translate={false}>{entry.text}</pre>
                    ))}
                  {entry.kind === 'check' && <small>{t('仅记录这次检查，原题以独立验收为准。')}</small>}
                  {onGuide && (
                    <button
                      type="button"
                      class="text-button"
                      data-guide-entry={entry.sequence}
                      onClick={() => onGuide(context)}
                    >
                      <Icon name="message-square" />
                      {t('针对这一步指导 Agent')}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {visible.length < records.length && (
        <button type="button" class="text-button research-earlier" onClick={() => setLimit(limit + 10)}>
          {t('查看更早的 {0} 条记录', Math.min(10, records.length - visible.length))}
        </button>
      )}
    </section>
  );
}
