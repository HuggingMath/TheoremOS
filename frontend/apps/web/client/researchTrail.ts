import { t } from '../i18n';
import type { WebRun } from '../shared';
import type { ResearchEntry, ResearchTrail } from '../trajectory';

export const entryId = (entry: ResearchEntry) => `research:${entry.sequence}`;
export function entryTitle(entry: ResearchEntry) {
  if (entry.kind === 'check')
    return entry.result === 'passed'
      ? t('局部 Lean 检查通过')
      : entry.result === 'timeout'
        ? t('局部 Lean 检查超时')
        : t('局部 Lean 检查未通过');
  if (entry.kind === 'file') return t('修改 Lean 文件');
  if (entry.kind === 'notes') return t('更新研究记录');
  if (entry.kind === 'plan') return t('研究计划');
  if (entry.kind === 'search') return t('检索 Lean 声明');
  return t('Agent 进展');
}

export function researchProgress(run: WebRun, trail?: ResearchTrail) {
  const entries = trail?.entries ?? [];
  const turn = run.events.findLast(event => event.type === 'turn_started' && event.details?.turn);
  const latest = entries.at(-1);
  const report = entries.findLast(entry => entry.kind === 'update' || entry.kind === 'plan');
  const check = entries.findLast(entry => entry.kind === 'check');
  const partial = Boolean(trail?.partial || run.actions?.dropped || run.actions?.partial);
  return { entries, turn, latest, report, check, partial };
}

export type ResearchProgress = ReturnType<typeof researchProgress>;
