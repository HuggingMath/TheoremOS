import { useState } from 'preact/hooks';
import { showPage, save, type Translate } from './frame';
import { collectField, fieldReceipt, fieldMetrics, type FieldReceipt } from './fieldRecords';
import { seconds } from './paperTrialLabels';
import { Contacts, contactRows, contactLines } from './FieldInvitations';
import type { Invitations } from './fieldContact';

function summarize(data: ReturnType<typeof collectField>, t: Translate) {
  const s = fieldMetrics(data);
  const fraction = (n: number, count: number) => (count ? n + '/' + count : '—');
  const time = (ms: number | null, n: number) => (ms === null ? '—' : seconds(ms) + ' s · n=' + n);
  const metrics = [
    [t('有效首份 / 编号容量', 'First receipts / available codes'), s.total + '/8'],
    [t('本人稿件 / 首次', 'Own drafts / first visits'), fraction(s.own, s.total)],
    [t('自动排序首条与所选一致', 'Automatic first matches choice'), fraction(s.first, s.own)],
    [t('按选择打开了本式意见', 'Opened the chosen review'), fraction(s.review, s.targeted)],
    [
      t('待人工核对 / 属前提 / 未匹配', 'Manual / premise / missing'),
      s.targeted ? [s.unread, s.premise, s.unlisted].join(' / ') : '—',
    ],
    [t('点击定位目标原句', 'Located target by clicking'), fraction(s.located, s.own)],
    [t('自报定位且能解释', 'Reported finding and explaining it'), fraction(s.explained, s.own)],
    [t('点击目标、能解释且无指导', 'Clicked, explained and unguided'), fraction(s.clearAfter, s.own)],
    [
      t('遗漏 / 误报 / 超范围 / 退出', 'Missed / false / outside / stopped'),
      [s.missed, s.falseAlarm, s.unsupported, s.stopped].join(' / '),
    ],
    [t('目标引用文字题设', 'Quoted context on target'), fraction(s.quoted, s.own)],
    [t('目标修订已重查', 'Rechecked target revision'), fraction(s.edited, s.own)],
    [t('作者前台中位数', 'Median author time'), time(s.time, s.nTime)],
    [t('相对平常耗时差中位数', 'Median difference vs usual'), time(s.difference, s.comparable)],
    [t('有目标回执 / 其中要求补条件', 'Replies / requested conditions'), s.peers + ' / ' + s.missingContext],
    [t('双方合计中位数', 'Median combined time'), time(s.pairTime, s.pairs)],
    [t('已观察到主动新题 / 可跟踪', 'New questions so far / eligible'), fraction(s.observed, s.eligible)],
    [t('14 天到期且有主动新题 / 到期', 'New question / completed windows'), fraction(s.returned, s.mature)],
  ];
  const list = (codes: string[]) => codes.join(', ') || '—';
  const notes = [
    t('练习', 'Practice') + ' ' + data.practice,
    t('无效', 'Invalid') + ' ' + data.invalid,
    t('相同副本', 'Duplicates') + ' ' + data.duplicates,
    t('冲突待核', 'Conflicts') + ' ' + list(data.conflicts),
    t('缺首份', 'Missing first') + ' ' + list(data.orphan),
    t('未收到试用反馈', 'No study receipt') + ' ' + list(data.missing),
  ];
  const details = data.groups.map(({ code, first, deadline, follow, other, voluntary, mature }) => [
    code + ' · ' + first.kind + ' · ' + first.before + ' → ' + first.after,
    t('是否自稿 / 指导情况', 'Own / guided') + ' · ' + (first.own ? 'yes' : 'no') + ' / ' + first.assisted,
    t('首次展开', 'Opening') +
      ' · ' +
      ('opening' in first ? first.opening : t('旧版自动排序', 'Legacy automatic order')),
    t('自动排序 / 定位原句 / 结果', 'Automatic position / located / result') +
      ' · ' +
      first.initial +
      ' / ' +
      (first.located ? 'yes' : 'no') +
      ' / ' +
      first.result,
    t('最终状态 / 引用题设 / 作者操作', 'Final status / quote / action') +
      ' · ' +
      first.status +
      ' / ' +
      (first.quoted ? 'yes' : 'no') +
      ' / ' +
      first.action,
    t('作者秒数 / 准备 / 参照', 'Author seconds / setup / usual') +
      ' · ' +
      [first.activeMs, first.setupMs, first.baselineMs].map(seconds).join(' / '),
    t('当前有效回执', 'Current replies') + ' · ' + first.replyCount,
    t('合作者初判 / 回应 / 初判秒数 / 共计秒数', 'Peer first / verdict / first seconds / total seconds') +
      ' · ' +
      (first.peer
        ? [first.peer.first, first.peer.verdict, seconds(first.peer.firstMs), seconds(first.peer.totalMs)].join(' / ')
        : '—'),
    (mature ? t('已到期', 'Window ended') : t('观察中', 'Observing')) + ' · ' + new Date(deadline).toISOString(),
    t('期内活动 / 窗口外次数', 'In-window visits / outside count') +
      ' · ' +
      (follow.map(r => r.activity).join(', ') || '—') +
      ' / ' +
      other,
    t('期内自报主动新题并明确处理', 'Reported voluntary decision in window') +
      ' · ' +
      (voluntary ? t('有', 'Observed') : t('未观察到', 'Not observed')),
  ]);
  const rules = [
    t(
      '自动排序反映程序自己的首选。按作者选择打开的意见、待人工读、前提和未匹配只统计新版首份自稿。',
      'Automatic ordering measures the system’s own choice. Opening outcomes use only first own drafts from the targeted version.',
    ),
    t(
      '定位与解释按首次自稿统计。点击定位只表示一次跳转。修订重查只说明程序重新分析过。',
      'Location and explanation refer to first visits with own drafts. A click is navigation. A recheck only establishes that analysis ran.',
    ),
    t(
      '耗时含准备，扣除暂停和后台。双方用时只计恰有一份回执且目标已计时的稿件。相对差为有独立决定、无回执、有可比计时的首份自稿用时减去本人填报的平常用时。',
      'Times include setup and exclude pauses. Pair times sum author and collaborator time for just one timed target reply and no other current replies. Differences use independent solo decisions with a prior timed comparison, subtracting the reported usual time.',
    ),
    t(
      '复用要求首份及后续均为本人稿件、无人指导、明确判断且有目标操作。按同一编号自报新题，首份结束后 336 小时内完成。缺少后续可能是漏交。',
      'Reuse requires an own draft, unguided decision and action on both visits. A new question is self-reported under the same code and completed within 336 hours. Missing receipts may reflect nonresponse.',
    ),
  ];
  return { metrics, notes, details, rules };
}
async function read(file: File) {
  try {
    if (file.size > 16384) return null;
    const result = fieldReceipt.safeParse(JSON.parse(await file.text()));
    if (result.success) return result.data;
  } catch {
    /* Treat unreadable input as invalid without keeping any private content. */
  }
  return null;
}
function Desk({ t }: { t: Translate }) {
  const [rows, setRows] = useState<(FieldReceipt | null)[]>([]);
  const [busy, setBusy] = useState(false);
  const [now, refresh] = useState(Date.now);
  const [contacts, setContacts] = useState<Invitations>({});
  const data = collectField(rows, now);
  const { metrics, notes, details, rules } = summarize(data, t);
  const outreach = contactLines(contacts, data, t);
  const title = t('自稿复核试用汇总', 'Manuscript pilot summary');
  async function add(files: File[]) {
    setBusy(true);
    const batch = await Promise.all(files.map(read));
    setRows(old => [...old, ...batch]);
    refresh(Date.now());
    setBusy(false);
  }
  function download() {
    const lines = [
      '# ' + title,
      '',
      new Date(now).toISOString(),
      '',
      notes.join(' · '),
      '',
      ...[...outreach, ...contactRows(contacts, t)].map(line => '- ' + line),
      '',
      ...metrics.map(([label, val]) => '- ' + label + '　' + val),
      '',
      ...rules,
    ];
    for (const [head, ...info] of details) lines.push('', '## ' + head, '', ...info.map(v => '- ' + v));
    save('Field-summary.md', lines.join('\n') + '\n');
  }
  return (
    <div class="paper-trial field">
      <div class="intro">
        <h1>{title}</h1>
        <p>
          {t(
            '只选作者自愿交回的 Field 文件，可分批添加。练习、冲突编号和缺首份的编号各自列出。刷新页面可重新选择。',
            'Add returned Field files in batches. Practice, conflicting codes and missing first visits are listed separately. Reload to start over.',
          )}
        </p>
      </div>
      <div class="row">
        <label class="upload">
          {busy ? t('读取中', 'Reading') : t('导入试用反馈', 'Import study receipts')}
          <input
            type="file"
            multiple
            accept=".json,application/json"
            disabled={busy}
            onChange={e => {
              const files = Array.from(e.currentTarget.files ?? []);
              e.currentTarget.value = '';
              void add(files);
            }}
          />
        </label>
        <button disabled={busy} onClick={() => refresh(Date.now())}>
          {t('更新观察日期', 'Update as of now')}
        </button>
        <button disabled={busy} onClick={download}>
          {t('下载汇总', 'Download summary')}
        </button>
      </div>
      <p class="guide" role="status">
        {notes.join(' · ')}
      </p>
      <Contacts entries={contacts} change={setContacts} lines={outreach} t={t} />
      <div class="spread">
        <section class="sheet trial-metrics">
          {metrics.map(([k, v]) => (
            <div key={k}>
              <span>{k}</span>
              <strong>{v}</strong>
            </div>
          ))}
        </section>
        <section class="paper">
          <h2>{t('逐份核对', 'Review by code')}</h2>
          <p>{new Date(now).toISOString()}</p>
          {!details.length && <p>{t('尚无可计入的首次反馈。', 'No eligible first receipt yet.')}</p>}
          {details.map(([head, ...info]) => (
            <details key={head}>
              <summary>{head}</summary>
              {info.map(v => (
                <p>{v}</p>
              ))}
            </details>
          ))}
          <div class="guide">
            {rules.map(v => (
              <p>{v}</p>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
showPage(t => <Desk t={t} />);
