import { useState } from 'preact/hooks';
import { showPage, save, type Translate } from './frame';
import { adoptionCounts, collectAdoption, feedback, type Cohort } from './adoptionRecords';
import { seconds } from './paperTrialLabels';

function summarize(data: Cohort, t: Translate) {
  const s = adoptionCounts(data);
  const fraction = (n: number, d: number) => (d ? n + ' / ' + d : '—');
  const names = (values: string[]) => values.join(', ') || '—';
  const time = (ms: number | null, n: number) => (ms === null ? '—' : seconds(ms) + ' s  (n = ' + n + ')');
  const metrics = [
    [t('有效首次自稿', 'Eligible first drafts'), String(s.first)],
    [t('中途结束 / 超范围或待前步', 'Stopped / outside scope or pending'), s.stopped + ' / ' + s.unsupported],
    [t('据此能作出明确判断', 'Definite judgment on evaluated step'), fraction(s.decided, s.first)],
    [
      t('无人指导、读对意图、能解释且明确判断', 'Unguided, understood, explained and decided'),
      fraction(s.explained, s.first),
    ],
    [t('自报工具误读 / 已结束', 'Reported misreading / completed'), fraction(s.misread, s.completed)],
    [t('提供可写入改法的次数', 'Edits offered'), String(s.offered)],
    [t('直接采纳 / 有改法', 'Accepted / offered'), fraction(s.accepted, s.offered)],
    [t('修改后采纳 / 有改法', 'Edited / offered'), fraction(s.manual, s.offered)],
    [t('拒绝建议 / 有改法', 'Declined / offered'), fraction(s.declined, s.offered)],
    [t('标为有意省略', 'Intentional omissions'), String(s.marked)],
    [t('省略后再受打扰 / 已回答', 'Bothered again / answered'), fraction(s.bothered, s.asked)],
    [t('省略后反馈缺失或未定', 'Omission feedback missing or unknown'), String(s.omitted - s.asked)],
    [t('修订后有对照 / 已结束且修订', 'Follow-ups / completed edits'), fraction(s.tracked, s.edited)],
    [t('新版整段保留 / 已结束且修订', 'Exact proof retained / completed edits'), fraction(s.retained, s.edited)],
    [t('整段保留且自报编译通过', 'Exact match with reported compilation'), fraction(s.compiled, s.edited)],
    [t('整段恢复原文 / 重传同版', 'Reverted proof / same file'), s.reverted + ' / ' + s.copies],
    [t('证明另有改写 / 无法定位', 'Rewritten / not located'), s.rewritten + ' / ' + s.unlocated],
    [t('自报保留实质内容 / 已回答', 'Reported keeping the substance / answered'), fraction(s.reported, s.answered)],
    [t('前台用时中位数', 'Median foreground time'), time(s.medianMs, s.timed)],
    [t('相对自报平常用时差中位数', 'Median difference vs usual'), time(s.difference, s.paired)],
    [t('愿在下一篇再用 / 已结束', 'Willing to reuse / completed'), fraction(s.willing, s.completed)],
    [t('已观察主动新题 / 首次明确判断', 'Voluntary new question / first decision'), fraction(s.returned, s.decided)],
    [t('已到期且主动新题 / 到期', 'Voluntary new question / closed windows'), fraction(s.observed, s.mature)],
  ];
  const notes = [
    t('练习文件', 'Practice files') + ' ' + data.practice,
    t('重复', 'Duplicates') + ' ' + data.duplicates,
    t('无效', 'Invalid') + ' ' + data.invalid,
    t('未配对', 'Unpaired') + ' ' + data.orphan,
    t('窗口外', 'Outside window') + ' ' + data.late,
    t('冲突待核', 'Conflicts') + ' ' + names(data.conflicts),
    t('缺首份', 'Missing first') + ' ' + names(data.missing),
  ];
  const details = data.groups.map(({ code, first: v, follow: f, voluntary, mature }) => [
    code + ' · ' + v.before + ' → ' + (v.after ?? 'stopped'),
    t('所选步骤 / 改法 / 操作', 'Step / offer / action') + ' · ' + [v.status, v.offer, v.action].join(' / '),
    t('读者 / 读对 / 能解释 / 指导 / 再用意愿', 'Reader / fit / explanation / help / willingness') +
      ' · ' +
      [v.audience, v.fits, v.explains, v.assisted, v.willing].join(' / '),
    t('首次操作 / 前台 / 参照（秒）', 'First action / active / usual (s)') +
      ' · ' +
      [v.decisionMs, v.activeMs, v.usualMs].map(seconds).join(' / '),
    t('文本对照 / 自报保留 / 编译 / 再受打扰', 'Comparison / kept / compiled / bothered') +
      ' · ' +
      (f ? [f.match, f.kept, f.compiled, f.repeated].join(' / ') : '—'),
    (mature ? t('窗口结束', 'Closed') : t('观察中', 'Observing')) +
      ' · ' +
      (voluntary ? t('已见主动新题', 'Voluntary return') : t('未见主动新题', 'No voluntary return observed')),
  ]);
  return { metrics, notes, details };
}
async function parse(file: File) {
  if (file.size > 16384) return null;
  try {
    const record = feedback.safeParse(JSON.parse(await file.text()));
    return record.success ? record.data : null;
  } catch {
    return null;
  }
}
function Desk({ t }: { t: Translate }) {
  const [rows, load] = useState<unknown[]>([]);
  const [busy, wait] = useState(false);
  const [now, refresh] = useState(() => Date.now());
  const title = t('作者采纳试用汇总', 'Author study summary');
  const data = collectAdoption(rows, now);
  const { metrics, notes, details } = summarize(data, t);
  const rules = [
    t(
      '按编号统计首次自稿。练习、冲突和缺首份单列。横线表示分母为零或缺数据。',
      'One first draft per code. Practice, conflicts and missing visits are separate. A dash means zero denominator or missing data.',
    ),
    t(
      '操作按撤回后的状态计。新版保留要求文件有变化且同一命题的证明正文一致。未收到对照、重传原文件和再次改写都不能据此判定放弃。',
      'Actions reflect undo. Retention requires a changed file and identical proof body for the same statement. Missing, identical or rewritten drafts do not establish abandonment.',
    ),
    t(
      '用时限于无人指导且明确判断的可核对步骤，从展示结果到提交判断。平常用时和编译结果由作者自报。',
      'Timing covers unguided decisions on evaluated steps, from result to judgment. Usual time and compilation are self-reported.',
    ),
    t(
      '对照和主动新题的窗口均为首次结束后 14 天。主动新题需自报主动、无人指导且完成明确判断。',
      'Both windows span 14 days after the first visit ends. A voluntary return needs a self-reported new question and an unguided decision.',
    ),
  ];
  async function add(files: File[]) {
    wait(true);
    const batch = await Promise.all(files.map(parse));
    load(old => [...old, ...batch]);
    refresh(Date.now());
    wait(false);
  }
  function download() {
    const lines = [
      '# ' + title,
      '',
      new Date(now).toISOString(),
      '',
      notes.join(' · '),
      '',
      ...metrics.map(([name, value]) => '- ' + name + '　' + value),
      '',
      ...rules,
    ];
    for (const [head, ...fields] of details) lines.push('', '## ' + head, '', ...fields.map(v => '- ' + v));
    save('Adoption-summary.md', lines.join('\n') + '\n');
  }
  return (
    <div class="adoption fixed-mesh">
      <div class="intro">
        <h1>{title}</h1>
        <p>
          {t(
            '可分批导入作者交回的 Visit 和 Follow 文件。Local 对照文件由作者留存。',
            'Add returned Visit and Follow files in batches. Authors keep their Local files.',
          )}
        </p>
      </div>
      <div class="row">
        <label class="upload">
          {t('导入回执', 'Import receipts')}
          <input
            type="file"
            multiple
            accept=".json"
            disabled={busy}
            aria-label={t('导入回执', 'Import receipts')}
            onChange={e => {
              const files = Array.from(e.currentTarget.files ?? []);
              e.currentTarget.value = '';
              void add(files);
            }}
          />
        </label>
        <button disabled={busy} onClick={download}>
          {t('下载汇总', 'Save summary')}
        </button>
        <button
          class="plain"
          disabled={busy}
          onClick={() => {
            load([]);
            refresh(Date.now());
          }}
        >
          {t('重新选择', 'Start over')}
        </button>
      </div>
      <p class="notice" role="status">
        {notes.join(' · ')}
      </p>
      <div class="spread">
        <section class="sheet">
          {metrics.map(([name, value]) => (
            <div class="adoption-stat" key={name}>
              <span>{name}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </section>
        <section class="paper">
          <h2>{t('统计口径', 'Definitions')}</h2>
          {rules.map(line => (
            <p key={line}>{line}</p>
          ))}
          {details.map(([name, ...lines]) => (
            <details key={name}>
              <summary>{name}</summary>
              {lines.map(s => (
                <p key={s}>{s}</p>
              ))}
            </details>
          ))}
        </section>
      </div>
    </div>
  );
}
showPage(t => <Desk t={t} />);
