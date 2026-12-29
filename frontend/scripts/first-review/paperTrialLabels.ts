import type { Second, Verdict } from './paperTrialRecords';
import type { Words } from './paperTex';

export const decisions: Record<Verdict, Words> = {
  keep: ['保留原式', 'Keep it'],
  edit: ['需要修改', 'Revise it'],
  unsure: ['暂不能判断', 'Unsure'],
};
export const endings: Record<Second, Words> = {
  unavailable: ['首题中途结束', 'Stopped before deciding'],
  end: ['首题后结束', 'Finished after first decision'],
  opened: ['只打开自稿', 'Opened own draft only'],
  repeat: ['重复首题', 'Repeated the first task'],
  unsupported: ['自稿待人工核对', 'Outside coverage'],
  checked: ['已核对，未判断', 'Checked, no verdict'],
  agree: ['认可意见', 'Agreed'],
  dispute: ['否决意见', 'Disagreed'],
  unsure: ['尚难判断', 'Unsure'],
};
export const evidenceLabels = {
  valid: ['符合题设', 'Consistent'],
  conflict: ['与题设冲突', 'Inconsistent'],
  unknown: ['无法判断', 'Unsure'],
} satisfies Record<string, Words>;
export const answers = { yes: ['是', 'Yes'], no: ['否', 'No'], unknown: ['不确定', 'Unsure'] } satisfies Record<
  string,
  Words
>;
export function seconds(ms: number | null) {
  return ms === null ? '—' : (ms / 1000).toFixed(1);
}
