import { useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import { fieldCodes, type FieldReceipt, type collectField } from './fieldRecords';
import {
  reasons,
  reasonKeys,
  shortReply,
  contactSummary,
  inviteVersion,
  inviteFile,
  type Reason,
  type Invitations,
} from './fieldContact';

export function ReplyOption({ code, t }: { code?: FieldReceipt['code']; t: Translate }) {
  const [reason, select] = useState<Reason>();
  return (
    <details class="field-reply">
      <summary>{t('这次没法试？可以只回一句话', 'Unable to try it? A short reply is enough')}</summary>
      <p>
        {t(
          '可选一项，复制下方文字回复邀请人。页面不会代发。',
          'Choose a reason if you wish and copy the text into your reply. You decide whether to send it.',
        )}
      </p>
      <select
        aria-label={t('这次遇到的困难', 'What got in the way')}
        value={reason ?? ''}
        onChange={e => select((e.currentTarget.value as Reason) || undefined)}
      >
        <option value="">{t('选择最主要的原因', 'Select the main reason')}</option>
        {reasonKeys.map(k => (
          <option key={k} value={k}>
            {t(...reasons[k])}
          </option>
        ))}
      </select>
      {reason && (
        <textarea
          aria-label={t('给邀请人的简短回复', 'Short reply to the organizer')}
          readOnly
          rows={2}
          value={shortReply(code, reason, t)}
          onFocus={e => e.currentTarget.select()}
        />
      )}
    </details>
  );
}
const labels = {
  sent: ['仅登记邀请', 'Invitation logged'],
  reply: ['已回信，原因未说明', 'Reply without a stated reason'],
  ...reasons,
} satisfies Record<string, [string, string]>;
export function contactLines(entries: Invitations, data: ReturnType<typeof collectField>, t: Translate) {
  const { invited, explicit, waiting, withReceipt, untracked, factors } = contactSummary(entries, data);
  const lines = [
    t('已登记邀请', 'Logged invitations') +
      ' ' +
      invited.length +
      ' · ' +
      t('其中有有效首份', 'With a valid first receipt') +
      ' ' +
      withReceipt.length +
      ' · ' +
      t('收到文字回信', 'Codes with a written reply') +
      ' ' +
      explicit.length,
  ];
  if (waiting.length) lines.push(t('仅见邀请记录', 'Only an invitation recorded') + ' · ' + waiting.join(', '));
  if (untracked.length)
    lines.push(t('有文件，未登记邀请', 'Files without a logged invitation') + ' · ' + untracked.join(', '));
  for (const { reason, codes, alsoFirst } of factors)
    lines.push(
      t(...reasons[reason]) +
        ' · ' +
        codes.join(', ') +
        ' · ' +
        t('其中有有效首份', 'With a valid first receipt') +
        ' ' +
        alsoFirst.length,
    );
  return lines;
}
export function contactRows(entries: Invitations, t: Translate) {
  return fieldCodes.flatMap(code => {
    const status = entries[code];
    return status ? [code + ' · ' + t(...labels[status])] : [];
  });
}
export function Contacts({
  entries,
  change,
  lines,
  t,
}: {
  entries: Invitations;
  change: (next: Invitations) => void;
  lines: string[];
  t: Translate;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<'loaded' | 'error'>();
  async function restore(file: File) {
    setBusy(true);
    try {
      if (file.size > 4096) throw Error('size');
      const record = inviteFile.parse(JSON.parse(await file.text()));
      change(record.entries);
      setNotice('loaded');
    } catch {
      setNotice('error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <details class="field-register">
      <summary>
        {t('邀请与回信', 'Invitations and replies')} · {lines[0]}
      </summary>
      <p>
        {t(
          '只登记已发出的邀请。收到回信后，可选对方明说的一项主要原因。无回复时保留「仅登记邀请」。回信和试用可以来自同一个人。',
          'Log only invitations already sent. Choose one reason the author explicitly gave, if any. A written reply and a study receipt can come from the same person.',
        )}
      </p>
      <div class="invite-grid">
        {fieldCodes.map(code => (
          <label key={code}>
            {code}
            <select
              disabled={busy}
              value={entries[code] ?? ''}
              onChange={e => {
                const next = { ...entries };
                const choice = e.currentTarget.value;
                if (choice) next[code] = choice as keyof typeof labels;
                else delete next[code];
                change(next);
                setNotice(undefined);
              }}
            >
              <option value="">{t('未登记', 'Unlogged')}</option>
              {Object.entries(labels).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(...label)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {lines.slice(1).map(line => (
        <p key={line}>{line}</p>
      ))}
      <div class="row read-actions">
        <button
          disabled={busy}
          onClick={() => save('Invitations.json', JSON.stringify({ version: inviteVersion, entries }, null, 2) + '\n')}
        >
          {t('下载邀请记录', 'Save invitation log')}
        </button>
        <label class="upload">
          {t('从文件恢复邀请记录', 'Restore invitation log')}
          <input
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={e => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (file) void restore(file);
            }}
          />
        </label>
      </div>
      <p>
        {t(
          '恢复会替换这八项登记。刷新前可下载保存，记录只含编号和所选类别。',
          'Restoring replaces these eight entries. Download before refreshing to keep only the codes and selected categories.',
        )}
      </p>
      {notice === 'error' && (
        <p role="alert">
          {t('邀请记录格式有误，请选 Invitations.json。', 'Invalid invitation log. Choose Invitations.json.')}
        </p>
      )}
      {notice === 'loaded' && <p role="status">{t('邀请记录已恢复。', 'Invitation log restored.')}</p>}
    </details>
  );
}
