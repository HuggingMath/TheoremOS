import { z } from 'zod';
import { fieldCodes, type FieldReceipt, type collectField } from './fieldRecords';
import type { Words } from './paperTex';

// This is the organizer's list of invitations and explicitly reported barriers.
// Its entries are independent of study sessions and never start a follow-up window.
export const reasons = {
  topic: ['手头没有适合这几类检查的推导', 'I have no suitable example for these checks'],
  time: ['这段时间没空试用', 'I have no time to try it right now'],
  account: ['我不想为试用注册新账户', 'I prefer to try tools without creating an account'],
  cost: ['我没有可用于 API 调用的预算', 'I have no budget for API calls'],
  private: ['我暂时不想用未发表的稿件试用', 'I prefer to keep unpublished work private'],
  agreement: ['这份稿件受合作或投稿约定限制', 'My collaboration or submission terms restrict what I can use'],
  preference: ['我不想在研究中使用 AI', 'I prefer to keep AI out of my research'],
  effort: ['我担心核查反馈会增加工作量', 'I am concerned about the time needed to verify feedback'],
  approach: ['我更愿意沿用自己的核对方式', 'I prefer my current review process'],
  access: ['我打不开试用页', 'I could not open the page'],
  input: ['原稿格式或公式识别让我没法继续', 'Formatting or formula recognition blocked me'],
  other: ['其他原因', 'Another reason'],
} satisfies Record<string, Words>;
export type Reason = keyof typeof reasons;
export const reasonKeys = Object.keys(reasons) as [Reason, ...Reason[]];
// A named attachment can prefill the two editable fields. Renamed or generic
// copies use the normal start page. Opening a file creates no receipt.
export function invitationDefaults(path: string) {
  const match = /(?:^|\/)TheoremOS-(F\d\d)-(identity|mesh|columns)\.html$/u.exec(path);
  const id = fieldCodes.find(code => code === match?.[1]);
  const topic = match?.[2];
  const kind = id && (topic === 'mesh' || topic === 'columns') ? topic : 'identity';
  return { id: id ?? '', kind } as const;
}
const response = z.enum(['sent', 'reply', ...reasonKeys]);
export const inviteVersion = 'theoremos.invitations.1';
export const inviteFile = z
  .object({
    version: z.literal(inviteVersion),
    entries: z.record(z.enum(fieldCodes), response),
  })
  .strict();
export type Invitations = z.infer<typeof inviteFile>['entries'];
export function shortReply(
  code: FieldReceipt['code'] | undefined,
  reason: Reason,
  t: (zh: string, en: string) => string,
) {
  const prefix = code && code !== 'demo' ? code + ' · ' : '';
  return prefix + t(...reasons[reason]) + t('。', '.');
}

export function contactSummary(entries: Invitations, data: ReturnType<typeof collectField>) {
  const invited = fieldCodes.filter(code => entries[code]);
  const first = new Set(data.groups.map(g => g.code));
  const received = new Set([...first, ...data.orphan, ...data.conflicts]);
  const untracked = fieldCodes.filter(code => !entries[code] && received.has(code));
  const explicit = invited.filter(code => entries[code] !== 'sent');
  const waiting = invited.filter(code => entries[code] === 'sent' && !received.has(code));
  const withReceipt = invited.filter(code => first.has(code));
  const factors = reasonKeys
    .map(reason => {
      const codes = invited.filter(code => entries[code] === reason);
      return { reason, codes, alsoFirst: codes.filter(code => first.has(code)) };
    })
    .filter(r => r.codes.length);
  return { invited, explicit, waiting, withReceipt, untracked, factors };
}
