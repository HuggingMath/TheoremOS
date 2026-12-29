import { useState } from 'preact/hooks';
import { save, showPage, type Translate } from './frame';
import { answers, decisions, endings, evidenceLabels, seconds } from './paperTrialLabels';
import {
  beforeHint,
  coefficient,
  collect,
  continued,
  independent,
  statistics,
  trialRecord,
  type TrialRecord,
} from './paperTrialRecords';

function report(data: ReturnType<typeof collect>, t: Translate) {
  const { rows, conflicts, missing } = data;
  const s = statistics(rows);
  const fraction = (hits: number, n = s.total) => (n ? hits + '/' + n : '—');
  const metrics = [
    [t('有效回执 / 预留编号', 'Valid receipts / reserved slots'), s.total + '/8'],
    [t('提交首题判断（含暂不能判断）', 'First verdict incl. unsure'), fraction(s.decided)],
    [t('首题中途结束', 'Stopped before verdict'), String(s.total - s.decided)],
    [t('识别初始取值冲突（事后回顾）', 'Identified invalid values in retrospect'), fraction(s.conflictsRecognized)],
    [t('两定义曾同时生效', 'Both definitions applied'), fraction(s.fixed)],
    [t('提示前生效且无外部协助', 'Before hint, no outside help'), fraction(s.noHelp)],
    [t('提交时仍生效 / 已提交', 'Still applied / submitted'), fraction(s.stillFixed, s.decided)],
    [t('首次生效的标注变更次数中位数', 'Median changes to first repair'), String(s.changes ?? '—')],
    [t('首次生效的前台秒数中位数', 'Median seconds to first repair'), seconds(s.repairMs)],
    [t('提交首题的前台秒数中位数', 'Median seconds to first verdict'), seconds(s.decisionMs)],
    [t('首题判对 / 已提交', 'Correct / submitted'), fraction(s.correct, s.decided)],
    [t('首题暂不能判断', 'Unsure on first task'), String(s.unsure)],
    [t('打开过操作提示', 'Hint opened'), String(s.hint)],
    [t('外部协助有 / 未知', 'Outside help yes / unknown'), s.helped + ' / ' + s.unknownHelp],
    [t('独立完成', 'Independent completion'), fraction(s.independent)],
    [t('打开自稿 / 已提交', 'Opened editor / submitted'), fraction(s.opened, s.decided)],
    [t('遇到重复题 / 打开自稿', 'Repeated first task / opened'), fraction(s.repeated, s.opened)],
    [t('曾超出规则 / 打开自稿', 'Outside coverage / opened'), fraction(s.unsupported, s.opened)],
    [t('自稿查到结果 / 已提交', 'Got second result / submitted'), fraction(s.checked, s.decided)],
    [t('自选复核 / 有效回执', 'Voluntary review / valid receipts'), fraction(s.continued)],
    [t('自选复核 / 已提交', 'Voluntary review / submitted'), fraction(s.continued, s.decided)],
    [t('自选复核 / 独立完成者', 'Voluntary review / independent'), fraction(s.independentContinued, s.independent)],
  ];
  const groups = s.variants.map(
    g =>
      t('系数 ', 'Coefficient ') +
      g.k +
      ' · ' +
      t('回收 / 正确 / 错判 / 独立完成', 'Received / correct / incorrect / independent') +
      '　' +
      [g.total, g.correct, g.wrong, g.independent].join(' / '),
  );
  const skipped = [
    t('练习', 'Practice') + ' ' + data.demos,
    t('无效', 'Invalid') + ' ' + data.invalid,
    t('相同副本', 'Duplicates') + ' ' + data.duplicates,
    t('冲突', 'Conflicts') + ' ' + (conflicts.join(', ') || '—'),
    t('尚无回执', 'No receipt') + ' ' + (missing.join(', ') || '—'),
  ];
  const definitions = [
    t(
      '独立完成要求作答时已代入两个定义、首题判对、事后指出取值冲突，且无内外提示。',
      'Independent completion requires both definitions at decision, a correct verdict, recognizing the invalid values afterwards and no help.',
    ),
    t(
      '自选复核要求自报来源不同、已得到结果并明确认可或否决，且无人指点。只反映同场选择。',
      'Voluntary review requires a distinct self-reported source, a result, an explicit verdict and no outside help. This measures one session.',
    ),
    t(
      '提示前按变更顺序判断。首题用时含暂不能判断，变更和纠正耗时只统计曾生效者。缺失与冲突编号单列。',
      'Hint order uses change counts. First timings include unsure verdicts. Repair medians cover successful attempts only. Missing and conflicting codes are listed separately.',
    ),
  ];
  return { metrics, groups, skipped, definitions };
}
function describe(r: TrialRecord, t: Translate) {
  const no = t('无', 'None');
  const repair = r.repair
    ? r.repair.changes +
      t(' 次 / ', ' changes / ') +
      seconds(r.repair.ms) +
      ' s · ' +
      (beforeHint(r) ? t('提示前或未提示', 'Before hint or no hint') : t('提示后', 'After hint'))
    : no;
  return [
    r.code + ' · ' + t('系数 ', 'Coefficient ') + coefficient(r.code),
    r.first ? t(...decisions[r.first.verdict]) + ' · ' + seconds(r.first.ms) + ' s' : t('中途结束', 'Stopped early'),
    t('首次生效 ', 'First repair ') + repair,
    t('总变更 ', 'All changes ') +
      r.changes +
      ' · ' +
      (r.inEffect ? t('保留标注', 'Still effective') : t('未生效', 'Not in effect')),
    t('提示 ', 'Hint ') +
      (r.hint ? seconds(r.hint.ms) + ' s' : no) +
      ' · ' +
      t('外部协助 ', 'Outside help ') +
      t(...answers[r.outsideHelp]),
    t('取值判断 ', 'Initial values ') + t(...evidenceLabels[r.evidence]),
    t('独立完成 ', 'Independent ') + t(...answers[independent(r) ? 'yes' : 'no']),
    t('重试原题 / 超出规则 ', 'Repeats / outside coverage ') + r.repeats + ' / ' + r.unsupported,
    t(...endings[r.second]) +
      (r.ownSource ? ' · ' + t('本人新稿 ', 'Own new input ') + t(...answers[r.ownSource]) : ''),
    t('自选复核 ', 'Voluntary review ') + t(...answers[continued(r) ? 'yes' : 'no']),
  ];
}
async function readReceipt(file: File) {
  try {
    if (file.size > 16384) return null;
    const parsed = trialRecord.safeParse(JSON.parse(await file.text()));
    if (parsed.success) return parsed.data;
  } catch {
    /* Count unreadable files without retaining their text. */
  }
  return null;
}
function Desk({ t }: { t: Translate }) {
  const [inputs, setInputs] = useState<(TrialRecord | null)[]>([]);
  const [busy, setBusy] = useState(false);
  const data = collect(inputs);
  const { metrics, groups, skipped, definitions } = report(data, t);
  const title = t('等式校对试用汇总', 'Equation trial summary');
  const details = data.rows.map(r => describe(r, t));
  async function read(files: File[]) {
    setBusy(true);
    const batch = await Promise.all(files.map(readReceipt));
    setInputs(old => [...old, ...batch]);
    setBusy(false);
  }
  function download() {
    const lines = [
      '# ' + title,
      '',
      skipped.join(' · '),
      '',
      ...metrics.map(([key, value]) => '- ' + key + '　' + value),
      '',
      ...groups,
      '',
      ...definitions,
    ];
    for (const [code, ...items] of details) lines.push('', '## ' + code, '', ...items.map(v => '- ' + v));
    save('TheoremOS-Trial.md', lines.join('\n') + '\n');
  }
  return (
    <div class="paper-trial">
      <div class="intro">
        <h1>{title}</h1>
        <p>
          {t(
            '导入作者自愿交回的 JSON，可多次添加。相同编号有冲突时，两份都暂缓计入。刷新后可重新选择文件。',
            'Add returned JSON receipts in one or more batches. Conflicting versions are excluded. Refresh to start over.',
          )}
        </p>
      </div>
      <div class="row">
        <label class="upload">
          {busy ? t('核对中', 'Reading') : t('导入回执', 'Import receipts')}
          <input
            type="file"
            multiple
            accept=".json,application/json"
            disabled={busy}
            onChange={e => {
              const files = Array.from(e.currentTarget.files ?? []);
              e.currentTarget.value = '';
              void read(files);
            }}
          />
        </label>
        <button disabled={busy} onClick={download}>
          {t('下载汇总', 'Download summary')}
        </button>
      </div>
      <p role="status" class="guide">
        {skipped.join(' · ')}
      </p>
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
          <h2>{t('按原稿查看', 'By manuscript')}</h2>
          {groups.map(v => (
            <p key={v}>{v}</p>
          ))}
          <div class="guide">
            {definitions.map(v => (
              <p key={v}>{v}</p>
            ))}
          </div>
          {details.map(([id, ...items]) => (
            <details key={id}>
              <summary>{id}</summary>
              {items.map(v => (
                <p key={v}>{v}</p>
              ))}
            </details>
          ))}
        </section>
      </div>
    </div>
  );
}
showPage(t => <Desk t={t} />);
