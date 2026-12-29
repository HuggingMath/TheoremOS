import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { downloadBlob } from '../../apps/web/client/downloadLean';
import { proofReason } from '../../apps/web/i18n/formalize';
import { proofDependencyPath } from '../../apps/web/formalizationTypes';
import { packageReport, response, slots } from './records';
import { readProof, type ProofReport } from './proofReport';
import { ProofView } from './ProofView';
import { ReviewTimer } from './ReviewTimer';

declare const KNOWN_SAMPLES: string[];
type Package = ReturnType<typeof packageReport.parse>;
const localDate = (time: number) =>
  new Date(time - new Date(time).getTimezoneOffset() * 60000).toISOString().slice(0, 19);

function Author() {
  const [english, setEnglish] = useState(!navigator.language.startsWith('zh'));
  const t = (cn: string, en: string) => (english ? en : cn);
  const [slot, setSlot] = useState('');
  const [focus, setFocus] = useState('');
  const [start, setStart] = useState(0);
  const ready = !!start;
  const [report, setReport] = useState<Package>();
  const [proof, setProof] = useState<ProofReport>();
  const [falseTime, setFalseTime] = useState('0');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [consent, setConsent] = useState(false);
  const [reading, setReading] = useState('');
  const [familiar, setFamiliar] = useState(false);
  const demo = slot === 'demo' || familiar;
  useEffect(() => {
    document.documentElement.lang = english ? 'en' : 'zh-CN';
  }, [english]);
  const question = t('你希望核对什么？', 'What should the review check?');
  const choose = t('请选择', 'Choose one');
  const focusItems = [
    ['hypothesis', t('假设和边界', 'Assumptions and boundary cases')],
    ['direction', t('充分性、必要性或量词', 'Implications or quantifiers')],
    ['arguments', t('定义和参数顺序', 'Definitions and argument order')],
    ['step', t('证明中的某一步', 'One step in a proof')],
    ['other', t('其他疑问', 'Something else')],
  ];
  const proofStatus: Record<string, string> = {
    checked: t('通过', 'Passed'),
    failed: t('报错', 'Error'),
    blocked: t('依赖受阻', 'Blocked'),
    unknown: t('待核验', 'Unknown'),
    placeholder: t('含占位证明', 'Placeholder'),
    unsupported: t('额外公理', 'Extra axiom'),
  };
  function save(form: HTMLFormElement) {
    const data = new FormData(form);
    const time = new Date(String(data.get('deliveredAt'))).getTime();
    if (!Number.isFinite(time) || time > Date.now()) {
      setError(t('请检查收到结果的时间。', 'Check the delivery time.'));
      return;
    }
    const result = response.safeParse({
      schema: 'theorem-os.author-response.v1',
      slot: demo ? 'demo' : slot,
      consent,
      focus,
      deliveredAt: new Date(time).toISOString(),
      assisted: data.has('assisted'),
      minutes: Number(data.get('minutes')),
      falseMinutes: Number(data.get('falseMinutes')),
      waitMinutes: data.get('waitMinutes') === '' ? null : Number(data.get('waitMinutes')),
      finding: data.get('finding'),
      location: data.get('location'),
      decision: data.get('decision'),
      willing: data.get('willing'),
      shared: data.has('shared'),
    });
    if (!result.success) {
      setError(
        t(
          '请检查各项。误报耗时应在复核总时间以内。',
          'Check the fields. Time spent on false alarms must fit within your review time.',
        ),
      );
      return;
    }
    downloadBlob(
      new Blob([JSON.stringify(result.data, null, 2) + '\n'], { type: 'application/json' }),
      'TheoremOS-' + result.data.slot + '.json',
    );
    setSaved(true);
    setError('');
  }
  async function inspect(file: File) {
    setBusy(true);
    setProof(undefined);
    setReport(undefined);
    setError('');
    setSaved(false);
    try {
      if (file.size > 8 * 1024 * 1024) throw Error();
      const raw = JSON.parse(await file.text());
      if (raw?.schema === 'theoremos.informal-proof.v1') {
        const data = await readProof(raw);
        if (KNOWN_SAMPLES.includes(data.manuscriptSha256)) setFamiliar(true);
        setProof(data);
      } else {
        const data = packageReport.parse(raw);
        if ([data.originalSha256, data.draftSha256].some(d => KNOWN_SAMPLES.includes(d))) setFamiliar(true);
        setReport(data);
      }
    } catch {
      setError(
        t(
          '报告未载入。请选工作台导出的整稿 JSON 或验证包内的 report.json。',
          'Report could not be loaded. Select a whole-proof JSON export or report.json from a verification package.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  function advance() {
    setStart(Date.now());
    setSaved(false);
    setError('');
    window.scrollTo(0, 0);
  }
  return (
    <>
      <header>
        <strong>
          Theorem<b>OS</b>
        </strong>
        <span>{t('作者复核', 'Author review')}</span>
        <button
          class="plain end"
          type="button"
          onClick={() => {
            setEnglish(!english);
            setError('');
          }}
        >
          {t('English', '中文')}
        </button>
      </header>
      <div class="container author">
        <div class="intro">
          <h1>
            {ready
              ? t('这次复核改变了什么？', 'What changed after review?')
              : t('选一条正在改的引理', 'Choose one lemma under revision')}
          </h1>
          <p>
            {ready
              ? t(
                  '请按自己实际做过的判断填写。保留原稿、发现误报和暂时存疑都可以。',
                  'Describe your own judgment. Keeping the draft, flagging an error and remaining uncertain are all valid outcomes.',
                )
              : t(
                  '先写下自己最在意的一步。收到 TheoremOS 的结果时，开始记录你自己核对的时间。',
                  'Identify one point that matters to you. Start timing your review when you receive the TheoremOS result.',
                )}
          </p>
        </div>
        <div class="spread">
          <aside class="paper">
            <h2>{t('我的核对目标', 'My review question')}</h2>
            <label>
              {t('试用编号', 'Participant code')}
              <select
                value={slot}
                onChange={e => {
                  setSlot(e.currentTarget.value);
                  setConsent(false);
                }}
                disabled={!!start}
              >
                <option value="">{choose}</option>
                <option value="demo">{t('练习或已见题', 'Practice or previously reviewed case')}</option>
                {slots.map(s => (
                  <option value={s}>
                    {s} · {s[0] === 'T' ? 'TeX' : 'Lean'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {question}
              <select value={focus} onChange={e => setFocus(e.currentTarget.value)} disabled={!!start}>
                <option value="">{choose}</option>
                {focusItems.map(([v, l]) => (
                  <option value={v}>{l}</option>
                ))}
              </select>
            </label>
            <label>
              {t('私人笔记（仅在此页）', 'Private note (this page only)')}
              <textarea
                rows={3}
                placeholder={t(
                  '例如，第三行用到的界能否反推第二行？',
                  'For example, does the bound in line 3 imply line 2?',
                )}
              />
            </label>
            {ready && (
              <>
                <h3>{t('核对原稿', 'Check your draft')}</h3>
                <p>
                  {t(
                    '可对照工作台，或读取「检查整份证明」导出的 JSON、验证包内的 report.json。',
                    'Use the workbench or open a whole-proof JSON export or an extracted report.json.',
                  )}
                </p>
                <label class="upload">
                  {t('读取本地复核报告', 'Read local report')}
                  <input
                    type="file"
                    disabled={busy}
                    accept=".json,application/json"
                    onChange={e => {
                      const file = e.currentTarget.files?.[0];
                      if (file) void inspect(file);
                      e.currentTarget.value = '';
                    }}
                  />
                </label>
                {proof && (
                  <>
                    <ProofView key={proof.manuscriptSha256} report={proof} english={english} />
                    <button
                      type="button"
                      class="plain"
                      onClick={() => {
                        setProof(undefined);
                        setSaved(false);
                      }}
                    >
                      {t('关闭报告', 'Close report')}
                    </button>
                  </>
                )}
                {report && (
                  <div class="evidence">
                    <h3>{t('题意复核', 'Statement review')}</h3>
                    <p>{report.review.summary}</p>
                    <h3>{t('原稿证明诊断', 'Submitted proof diagnostics')}</h3>
                    <p>
                      {report.proofCheck === 'checked'
                        ? t('完整稿通过的定理', 'Proofs passed in the full draft') +
                          ' · ' +
                          report.targets.filter(d => d.proof?.status === 'checked').length +
                          ' / ' +
                          report.targets.length
                        : t('整稿证明待核验', 'Full proofs pending verification')}
                    </p>
                    {report.proofCheck === 'checked' &&
                      report.declarations.map(row => {
                        const { name, proof, sourceLine } = row;
                        if (!proof || proof.status === 'checked') return null;
                        const error = proof.error;
                        const position = error ?? proof.placeholder;
                        const label =
                          error?.kind === 'goals' ? t('证明未完成', 'Incomplete proof') : proofStatus[proof.status];
                        return (
                          <details key={name} open>
                            <summary>
                              {name} · {label}
                              {position && ' · ' + position.line + ':' + position.column}
                            </summary>
                            {sourceLine && <pre>{sourceLine}</pre>}
                            {error && !error.types && error.kind !== 'other' && error.kind !== 'goals' && (
                              <p>{proofReason(error, english ? 'en' : 'zh')}</p>
                            )}
                            {error?.types && (
                              <p>
                                {t('这一步给出', 'This step gives')} <code>{error.types.actual}</code> ·{' '}
                                {t('此处需要', 'Required here')} <code>{error.types.expected}</code>
                              </p>
                            )}
                            {error?.goal && (
                              <p>
                                {t('首个未完成的目标', 'First open goal')} <code>{error.goal}</code>
                              </p>
                            )}
                            {proof.blockedBy !== undefined && (
                              <p>{proofDependencyPath(report.declarations, row).join(' → ')}</p>
                            )}
                            {proof.axiom && <p>{proof.axiom}</p>}
                          </details>
                        );
                      })}
                    {report.review.issues.map(issue => (
                      <details>
                        <summary>{t('对照原文和 Lean', 'Compare the source and Lean')}</summary>
                        <blockquote>{issue.originalFragment}</blockquote>
                        <pre>{issue.leanFragment}</pre>
                        <p>{issue.explanation}</p>
                      </details>
                    ))}
                    {report.review.questions.map(q => (
                      <p>{q}</p>
                    ))}
                    <details>
                      <summary>{t('查看当前陈述', 'Inspect the statements')}</summary>
                      {report.targets.map(target => (
                        <pre>{target.header}</pre>
                      ))}
                    </details>
                    {report.history.map((step, i) => (
                      <details>
                        <summary>
                          {t('修订 ', 'Edit ')}
                          {i + 1} · {step.changes.map(c => c.name).join(', ')}
                        </summary>
                        {step.changes.map(c => (
                          <div>
                            <h4>{t('改前', 'Before')}</h4>
                            <pre>{c.before}</pre>
                            <h4>{t('改后', 'After')}</h4>
                            <pre>{c.after}</pre>
                          </div>
                        ))}
                        {step.observed.map(row => (
                          <p>
                            {row.name} · {proofStatus[row.before] ?? row.before} → {proofStatus[row.after] ?? row.after}
                          </p>
                        ))}
                      </details>
                    ))}
                    <button
                      class="plain"
                      type="button"
                      onClick={() => {
                        setReport(undefined);
                        setSaved(false);
                      }}
                    >
                      {t('关闭报告', 'Close report')}
                    </button>
                  </div>
                )}
              </>
            )}
          </aside>
          <section class="sheet">
            {!ready ? (
              <>
                <h2>{t('保留你原来的思路', 'Keep your own reasoning in view')}</h2>
                <p>
                  {t(
                    '选一条此前没用 TheoremOS 看过的引理。在工作台提交最少的必要上下文，留下原稿供自己对照。',
                    'Use a lemma you have never given TheoremOS. Submit just the necessary context in the workbench. Keep a copy of the original.',
                  )}
                </p>
                <div class="guide">
                  <h3>TeX</h3>
                  <p>
                    {t(
                      '核对原文、条件和回译。若有推导，先找第一处需要解释的步骤。',
                      'Compare the source, assumptions and back-translation. Identify the first step that needs an explanation.',
                    )}
                  </p>
                  <h3>Lean</h3>
                  <p>
                    {t(
                      '选择“复核 Lean 草稿”，固定原文和代码。陈述核对与证明检查分别判断。',
                      'Choose Review a Lean draft and keep the source and code fixed. Check statement fidelity and proof status separately.',
                    )}
                  </p>
                </div>
                <p class="notice">
                  {t(
                    '本页离线运行。回执仅包含编号、选择和时间。笔记与报告只在此页显示。关闭前请下载回执。',
                    'This form runs offline. Only your code, choices and timing go into the response. Notes and reports stay on this page. Download before closing.',
                  )}
                </p>
                <label class="tick">
                  <input type="checkbox" checked={consent} onChange={e => setConsent(e.currentTarget.checked)} />
                  {demo
                    ? t('用练习模式走一遍', 'Practise the workflow')
                    : t(
                        '我同意按编号记录这次试用，并确认本次使用自己的新稿。',
                        'I agree to a coded response and confirm this is my own previously untested draft.',
                      )}
                </label>
                <button class="primary" disabled={!slot || !focus || !consent} onClick={advance}>
                  {t('已收到结果，开始核对', 'Result received · Start review')}
                </button>
              </>
            ) : (
              <form
                onInput={() => {
                  setSaved(false);
                  setError('');
                }}
                onSubmit={e => {
                  e.preventDefault();
                  save(e.currentTarget);
                }}
              >
                <ReviewTimer
                  english={english}
                  fill={(total, part) => {
                    setReading(total);
                    setFalseTime(part);
                    setSaved(false);
                  }}
                />
                {demo && (
                  <p class="notice">
                    {t(
                      '练习或已见材料。本次回执从正式统计中排除。',
                      'Practice mode. This response will be excluded from the study.',
                    )}
                  </p>
                )}
                <label>
                  {t('这次发现了什么？', 'What did you find?')}
                  <select name="finding" required>
                    <option value="">{choose}</option>
                    <option value="new">{t('发现了此前没意识到的问题', 'A problem I had missed')}</option>
                    <option value="known">{t('确认了已有疑虑', 'Confirmed a prior concern')}</option>
                    <option value="clear">{t('核过的部分可以保留', 'The checked part holds up')}</option>
                    <option value="false">{t('指出的问题是误报', 'The concern was a false alarm')}</option>
                    <option value="uncertain">{t('还无法判断', 'I cannot tell yet')}</option>
                  </select>
                </label>
                <label>
                  {t('你的原步骤得到了怎样的处理？', 'How was your original step handled?')}
                  <select name="location" required>
                    <option value="">{choose}</option>
                    <option value="exact">{t('指出了具体位置和原因', 'Located the step and explained why')}</option>
                    <option value="partial">
                      {t('指出了位置，理由还不够', 'Located it with insufficient explanation')}
                    </option>
                    <option value="bypassed">
                      {t('绕过了原步骤，另给了证明', 'Gave another proof and skipped my step')}
                    </option>
                    <option value="missed">{t('原问题未被指出', 'Missed the issue')}</option>
                    <option value="na">{t('无需定位', 'Not applicable')}</option>
                  </select>
                </label>
                <label>
                  {t('到目前为止，稿件有什么变化？', 'What has changed in your manuscript so far?')}
                  <select name="decision" required>
                    <option value="">{choose}</option>
                    <option value="assumption">{t('已改假设或范围', 'Revised assumptions or scope')}</option>
                    <option value="conclusion">{t('已改结论或量词', 'Revised conclusion or quantifiers')}</option>
                    <option value="proof">{t('已改证明', 'Revised proof')}</option>
                    <option value="wording">{t('已澄清表述', 'Clarified wording')}</option>
                    <option value="planned">{t('准备修改', 'Plan to revise')}</option>
                    <option value="keep">{t('保留原稿', 'Kept the original')}</option>
                    <option value="declined">{t('拒绝了建议', 'Rejected a suggestion')}</option>
                    <option value="pending">{t('待定', 'Undecided')}</option>
                  </select>
                </label>
                <h3>{t('判断成本', 'Review effort')}</h3>
                <label>
                  {t('收到结果的当地时间', 'Local time of delivery')}
                  <input type="datetime-local" step="1" name="deliveredAt" required defaultValue={localDate(start)} />
                </label>
                <div class="pair">
                  <label>
                    {t('本人核对（分钟）', 'My review (min)')}
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      name="minutes"
                      required
                      value={reading}
                      onInput={e => setReading(e.currentTarget.value)}
                    />
                  </label>
                  <label>
                    {t('其中查误报（分钟）', 'Of which false alarms (min)')}
                    <input
                      type="number"
                      min="0"
                      step="any"
                      name="falseMinutes"
                      required
                      value={falseTime}
                      onInput={e => setFalseTime(e.currentTarget.value)}
                    />
                  </label>
                </div>
                <label>
                  {t('另计系统等待（分钟，未知可留空）', 'System wait (min, optional)')}
                  <input type="number" min="0" step="any" name="waitMinutes" />
                </label>
                <label>
                  {t('还愿意用它核对其他引理吗？', 'Would you use this on another lemma?')}
                  <select name="willing" required>
                    <option value="">{choose}</option>
                    <option value="yes">{t('愿意', 'Yes')}</option>
                    <option value="maybe">{t('不确定', 'Unsure')}</option>
                    <option value="no">{t('不愿意', 'No')}</option>
                  </select>
                </label>
                <label class="tick">
                  <input type="checkbox" name="assisted" />
                  {t('有人协助我完成这次核对', 'I had help with this review')}
                </label>
                <label class="tick">
                  <input type="checkbox" name="shared" />
                  {t('我已主动把结果转给合作者', 'I have shared the result with a collaborator')}
                </label>
                <button class="primary" disabled={busy}>
                  {demo ? t('下载练习回执', 'Download practice response') : t('下载试用回执', 'Download response')}
                </button>
                {saved && (
                  <p role="status">
                    {t(
                      '已生成 JSON。由你决定是否把回执交给试用组织者。',
                      'JSON created. You decide whether to give it to the organizer.',
                    )}
                  </p>
                )}
              </form>
            )}
            {error && <p role="alert">{error}</p>}
          </section>
        </div>
      </div>
    </>
  );
}
render(<Author />, document.querySelector('main')!);
