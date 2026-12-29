import { useMemo, useState } from 'preact/hooks';
import { save, showPage, type Translate } from './frame';
import { Review } from './PaperReview';
import { FixedMeshReview } from './FixedMeshReview';
import { ReplyOption } from './FieldInvitations';
import { invitationDefaults } from './fieldContact';
import { reviewManuscript, type Case } from './paperAnalysis';
import { markable } from './paperMarks';
import { latex, maxSource, type Words, type Span } from './paperTex';
import { reviewStart } from './paperTriage';
import { decisions, answers, seconds } from './paperTrialLabels';
import { useReviewClock } from '../author-study/ReviewTimer';
import {
  fieldCodes,
  fieldReceipt,
  targetedVersion,
  targetSnapshot,
  type FieldReceipt,
  type FieldSnapshot,
} from './fieldRecords';

type Language = { t: Translate };
type Entry = Pick<FieldReceipt, 'code' | 'kind' | 'activity' | 'baselineMs' | 'own'>;
type Start = {
  source: string;
  target?: Span;
  before: FieldReceipt['before'];
  initial: FieldReceipt['initial'];
  opening: ReturnType<typeof reviewStart>['opening'];
  setupMs: number;
};
type End = FieldSnapshot & Pick<FieldReceipt, 'ended' | 'activeMs'>;
const topics: Record<Case, Words> = {
  identity: ['多项式恒等式', 'Polynomial identities'],
  mesh: ['复合梯形公式', 'Composite trapezoidal rule'],
  columns: ['定理 3.4 的递推下标', 'Theorem 3.4 recurrence indices'],
};
const activities: Record<Entry['activity'], Words> = {
  first: ['第一次使用本试用页', 'First use of this study page'],
  same: ['接着查上一次的问题', 'Revisiting the same question'],
  new: ['自己决定查另一个问题', 'Another question on my own initiative'],
  requested: ['有人请我再试一次', 'Asked to try again'],
};
const results: Record<FieldReceipt['result'], Words> = {
  explained: ['指到目标这一步，我能说明理由', 'Reached the step and I can explain why'],
  located: ['指到这一步，理由还不清楚', 'Reached it, but the reasoning is unclear'],
  missed: ['没有指到我要查的地方', 'Missed the step I intended'],
  false: ['这条意见有误', 'I found the suggestion wrong'],
  unsupported: ['这段推导超出工具范围', 'Outside coverage'],
  stopped: ['中途结束', 'Stopped early'],
};
function Choices<K extends string>({
  label,
  items,
  value,
  change,
  t,
}: {
  label: string;
  items: Partial<Record<K, Words>>;
  value?: K;
  change: (key: K) => void;
  t: Translate;
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div class="row">
        {(Object.keys(items) as K[]).map(k => (
          <button aria-pressed={value === k} onClick={() => change(k)} key={k}>
            {t(items[k]![0], items[k]![1])}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
function Welcome({ t, begin }: Language & { begin: (entry: Entry) => void }) {
  const direct = /\/TheoremOS-F0[1-8]-fixed\.html$/u.test(location.pathname);
  const defaults = invitationDefaults(
    direct ? location.pathname.replace(/-fixed\.html$/u, '-mesh.html') : location.pathname,
  );
  const [compareLean, setCompareLean] = useState(direct);
  const [id, setId] = useState<string>(defaults.id);
  const [kind, setKind] = useState<Case>(defaults.kind);
  const [activity, setActivity] = useState<Entry['activity']>('first');
  const [time, setTime] = useState('');
  const [own, setOwn] = useState(false);
  const code = fieldCodes.find(c => c === id.trim().toUpperCase());
  const minutes = Number(time);
  const validTime = !time || (/^\d{1,5}(?:\.\d{1,3})?$/u.test(time) && minutes > 0);
  function start(code: Entry['code']) {
    begin({ code, kind, activity, own, baselineMs: time ? Math.round(minutes * 60000) : null });
    window.scrollTo(0, 0);
  }
  if (compareLean) return <FixedMeshReview t={t} code={code} close={() => setCompareLean(false)} />;
  return (
    <div class="field-intro">
      <div class="intro">
        <h1>{t('核对自己稿里的一步', 'Check one step in your manuscript')}</h1>
        <p>
          {t(
            '本页用离线规则检查你选的公式。免注册，无需 API 密钥或费用。',
            'Check a formula with offline rules. This page is free to use and requires no account or API key.',
          )}
        </p>
      </div>
      <div class="spread detail">
        <section class="sheet">
          <h2>{t('这次要检查什么？', 'What are you checking?')}</h2>
          <label>
            {t('推导类型', 'Type of derivation')}
            <select value={kind} onChange={e => setKind(e.currentTarget.value as Case)}>
              {(Object.keys(topics) as Case[]).map(k => (
                <option value={k}>{t(...topics[k])}</option>
              ))}
            </select>
          </label>
          {kind === 'mesh' && (
            <button class="plain" onClick={() => setCompareLean(true)}>
              {t('对照已有 Lean 稿（独立于计时试用）', 'Compare a fixed Lean draft outside the timed study')}
            </button>
          )}
          <label>
            {t('本次使用', 'This visit')}
            <select value={activity} onChange={e => setActivity(e.currentTarget.value as Entry['activity'])}>
              {(Object.keys(activities) as Entry['activity'][]).map(k => (
                <option value={k}>{t(...activities[k])}</option>
              ))}
            </select>
          </label>
          <label class="identity-intent">
            <input type="checkbox" checked={own} onChange={e => setOwn(e.currentTarget.checked)} />
            {t('这是我正在写或合写的稿件', 'This is my own or coauthored draft')}
          </label>
          <label>
            {t('平常独立核对相近一步的实测分钟数（选填）', 'Recorded minutes for a similar solo check (optional)')}
            <input
              placeholder={t('没有计时请留空', 'Leave blank if not timed')}
              value={time}
              inputMode="decimal"
              onInput={e => setTime(e.currentTarget.value.trim())}
            />
          </label>
          {!validTime && (
            <p role="alert">
              {t('请填正数，最多三位小数。', 'Use a positive number with up to three decimal places.')}
            </p>
          )}
        </section>
        <section class="paper">
          <h2>{t('在本机完成', 'Work locally')}</h2>
          <p>
            {t(
              '准备好一小段 LaTeX 再开始。进入原稿页后计时，切到后台自动暂停。等合作者时可手动暂停，请保留此标签页。',
              'Have a short LaTeX passage ready. Timing starts on the input screen and pauses in the background. Keep this tab open and pause while waiting for a collaborator.',
            )}
          </p>
          <p>
            {t(
              '你可以在结束时预览反馈，自行决定是否交回。反馈含编号、时间、选择和操作结果，稿件与批注留在本机。',
              'Preview the optional receipt before sharing it. It contains a code, times, choices and actions. Your manuscript and notes stay local.',
            )}
          </p>
          <label>
            {t('试用编号', 'Study code')}
            <input value={id} placeholder="F01 – F08" maxLength={8} onInput={e => setId(e.currentTarget.value)} />
          </label>
          {id && !code && <p role="alert">{t('请核对编号，或直接练习。', 'Check your code or use practice mode.')}</p>}
          <div class="row read-actions">
            <button class="primary" disabled={!code || !validTime} onClick={() => code && start(code)}>
              {t('开始自稿复核', 'Start review')}
            </button>
            <button disabled={!validTime} onClick={() => start('demo')}>
              {t('无编号练习', 'Practice without a code')}
            </button>
          </div>
        </section>
      </div>
      <ReplyOption code={code} t={t} />
    </div>
  );
}
function Prepare({
  kind,
  code,
  t,
  open,
}: { kind: Case; code: Entry['code']; open: (s: Omit<Start, 'setupMs'>) => void } & Language) {
  const [source, change] = useState('');
  const [index, setIndex] = useState<number>();
  const [before, setBefore] = useState<FieldReceipt['before']>();
  const parsed = useMemo(() => latex(source), [source]);
  const spans = useMemo(() => (kind === 'identity' ? markable(source) : parsed.spans), [kind, parsed, source]);
  const at = index === undefined ? undefined : spans[index];
  function start() {
    if (!before) return;
    const { initial, opening } = reviewStart(reviewManuscript(kind, source), at?.start ?? -1);
    open({ source, target: at, before, initial, opening });
    window.scrollTo(0, 0);
  }
  return (
    <>
      <div class="intro">
        <h1>{t('先选要核对的公式', 'Choose the step to check')}</h1>
        <p>
          {t(...topics[kind])} ·{' '}
          {t(
            '保留相关定义和文字条件。开始复核后原稿会固定，可在原句上标注和修订。',
            'Include relevant definitions and assumptions. You can annotate and revise the frozen excerpt.',
          )}
        </p>
      </div>
      <div class="spread detail">
        <section class="sheet">
          <label>
            {t('粘贴原稿', 'Paste manuscript')}
            <textarea
              spellcheck={false}
              rows={10}
              placeholder={t(
                '含文字时请用 $…$ 或公式环境标出公式。',
                'Use $…$ or a math environment when including prose.',
              )}
              value={source}
              onInput={e => {
                change(e.currentTarget.value);
                setIndex(undefined);
                setBefore(undefined);
              }}
            />
          </label>
          {source && parsed.issue && <p role="alert">{t(...parsed.issue)}</p>}
        </section>
        <section class="paper">
          <h2>{t('你这次关心哪一步？', 'Which step are you interested in?')}</h2>
          {!source && <p>{t('粘贴后会在这里列出原稿中的公式。', 'The formulas in your excerpt will appear here.')}</p>}
          <div class="field-targets">
            {spans.map((s, i) => (
              <button
                key={s.start}
                aria-pressed={index === i}
                onClick={() => {
                  setIndex(i);
                  setBefore(undefined);
                }}
              >
                L{s.line} · {s.text}
              </button>
            ))}
          </div>
          {source.trim() && (
            <button
              class="plain"
              aria-pressed={index === -1}
              onClick={() => {
                setIndex(-1);
                setBefore(undefined);
              }}
            >
              {t('列表里没有我要查的公式', 'My target is missing')}
            </button>
          )}
          {index !== undefined && (
            <Choices
              label={t('看意见前，你准备怎样处理？', 'What would you do before seeing the review?')}
              t={t}
              items={decisions}
              value={before}
              change={setBefore}
            />
          )}
          <button
            class="primary"
            disabled={!before || index === undefined || !source.trim() || source.length > maxSource}
            onClick={start}
          >
            {t('看复核意见', 'Show review')}
          </button>
        </section>
      </div>
      <ReplyOption code={code} t={t} />
    </>
  );
}
function Summary({
  t,
  entry,
  start,
  end,
  started,
  session,
  located,
  resume,
}: Language & {
  entry: Entry;
  start: Start;
  end: End;
  started: number;
  session: string;
  located: boolean;
  resume: () => void;
}) {
  const [result, setResult] = useState<FieldReceipt['result']>();
  const [after, setAfter] = useState<FieldReceipt['after']>();
  const [assisted, setAssisted] = useState<FieldReceipt['assisted']>();
  const [locked, setLocked] = useState<FieldReceipt>();
  const parsed = fieldReceipt.safeParse({
    version: targetedVersion,
    opening: start.opening,
    ...entry,
    session,
    started,
    ...end,
    setupMs: start.setupMs,
    before: start.before,
    initial: start.initial,
    located,
    result,
    after: result === 'stopped' ? 'unsure' : after,
    assisted,
  });
  const receipt = locked ?? (parsed.success ? parsed.data : undefined);
  const { explained, ...others } = results;
  const available = end.status === 'unread' || end.status === 'missing' ? others : results;
  return (
    <div class="field-end">
      <div class="intro">
        <h1>{t('这一步最后怎么处理？', 'What did you decide?')}</h1>
        <p>
          {t('作者前台用时', 'Author time')} {seconds(end.activeMs)} s · {t('其中准备原稿', 'Preparation')}{' '}
          {seconds(start.setupMs)} s
          {end.peer?.totalMs != null
            ? ' · ' + t('合作者', 'Collaborator') + ' ' + seconds(end.peer.totalMs) + ' s'
            : ''}
        </p>
      </div>
      <div class="spread detail">
        <section class="sheet">
          {start.target && (
            <code>
              L{start.target.line} · {start.target.text}
            </code>
          )}
          {!locked ? (
            <>
              <Choices
                t={t}
                label={t('这次复核的结果', 'What happened?')}
                items={available}
                value={result}
                change={setResult}
              />
              {result !== 'stopped' && (
                <Choices
                  t={t}
                  label={t('现在的判断', 'Your decision now')}
                  items={decisions}
                  value={after}
                  change={setAfter}
                />
              )}
              <Choices
                t={t}
                label={t('是否有人指导你操作或作答？', 'Did anyone guide your use or judgment?')}
                items={answers}
                value={assisted}
                change={setAssisted}
              />
              <button class="plain" onClick={resume}>
                {t('返回原稿继续计时', 'Resume review')}
              </button>
            </>
          ) : (
            <p>{t('已完成。再次下载会得到同一份反馈。', 'Complete. Downloading again gives the same receipt.')}</p>
          )}
          {!locked && <ReplyOption code={entry.code} t={t} />}
        </section>
        <section class="paper">
          <h2>{t('试用反馈预览', 'Study receipt preview')}</h2>
          <p>
            {t(
              '只在愿意时将 Field 开头的文件交给主持人。原稿、行号、公式和自由文字均已省略。',
              'Only share the Field file with the organizer if you wish. It omits the source, line numbers, formulas and free text.',
            )}
          </p>
          {receipt ? (
            <>
              <p>
                {t('试用编号', 'Code')} · {entry.code} · {t('原稿定位', 'Clicked target')} ·{' '}
                {t(...answers[located ? 'yes' : 'no'])} · {t('原文题设', 'Quoted')} ·{' '}
                {t(...answers[end.quoted ? 'yes' : 'no'])}
              </p>
              <pre>{JSON.stringify(receipt, null, 2)}</pre>
            </>
          ) : (
            <p role="status">
              {result && assisted && (after || result === 'stopped')
                ? t('计时记录异常，请检查本机时钟后返回原稿。', 'Check the system clock and resume the review.')
                : t('完成选择即可预览。也可以直接关页。', 'Complete the choices to preview, or close the page.')}
            </p>
          )}
          <button
            class="primary"
            disabled={!receipt}
            onClick={() => {
              if (receipt) {
                setLocked(receipt);
                save(
                  'Field-' + entry.code + '-' + session.slice(0, 8) + '.json',
                  JSON.stringify(receipt, null, 2) + '\n',
                );
              }
            }}
          >
            {entry.code === 'demo'
              ? t('下载练习反馈', 'Download practice receipt')
              : t('下载试用反馈', 'Download study receipt')}
          </button>
        </section>
      </div>
    </div>
  );
}
function Active({ t, entry }: Language & { entry: Entry }) {
  const [{ started, session }] = useState(() => ({ started: Date.now(), session: crypto.randomUUID() }));
  const [start, setStart] = useState<Start>();
  const [end, setEnd] = useState<End>();
  const [located, setLocated] = useState(false);
  const clock = useReviewClock();
  function finish(snapshot: FieldSnapshot) {
    setEnd({ ...snapshot, activeMs: Math.round(clock.stop().seconds * 1000), ended: Date.now() });
    window.scrollTo(0, 0);
  }
  const target = start?.target;
  return (
    <>
      {!end && (
        <div class="row field-time">
          <strong>
            {entry.code === 'demo' ? t('练习', 'Practice') : entry.code} ·{' '}
            {clock.display.running ? t('前台用时', 'Active time') : t('已暂停', 'Paused')}{' '}
            {Math.floor(clock.display.seconds)} s
          </strong>
          <button onClick={clock.display.running ? clock.stop : clock.resume}>
            {clock.display.running ? t('暂停计时', 'Pause') : t('继续计时', 'Resume')}
          </button>
        </div>
      )}
      <div hidden={!!end || !clock.display.running}>
        {start ? (
          <Review
            t={t}
            field={{
              kind: entry.kind,
              source: start.source,
              target: target?.start ?? -1,
              locate: () => setLocated(true),
              controls: (analysis, responses, replies, revision) => {
                const snap = targetSnapshot(analysis, target?.start ?? -1, responses, replies, revision);
                return (
                  <div class="row field-focus">
                    <div>
                      <h2>{t('本次要核对的原句', 'Your chosen step')}</h2>
                      <code>
                        {target ? 'L' + target.line + ' · ' + target.text : t('目标未列出', 'Target not listed')}
                      </code>
                      {snap.peer && (
                        <p>
                          {t('已收到本式回执', 'Reply attached')}
                          {snap.peer.totalMs != null ? ' · ' + seconds(snap.peer.totalMs) + ' s' : ''}
                        </p>
                      )}
                      <p class="fine">
                        {t(
                          '离开前请先下载想保留的报告或修订稿。',
                          'Save any report or revision you want before finishing.',
                        )}
                      </p>
                    </div>
                    <button onClick={() => finish(snap)}>{t('结束并预览反馈', 'Finish and preview receipt')}</button>
                  </div>
                );
              },
            }}
          />
        ) : (
          <Prepare
            kind={entry.kind}
            code={entry.code}
            t={t}
            open={choice => setStart({ ...choice, setupMs: Math.round(clock.read().seconds * 1000) })}
          />
        )}
      </div>
      {end && start && (
        <Summary
          t={t}
          entry={entry}
          started={started}
          session={session}
          start={start}
          end={end}
          located={located}
          resume={() => {
            setEnd(undefined);
            clock.resume();
            window.scrollTo(0, 0);
          }}
        />
      )}
    </>
  );
}
function Field({ t }: Language) {
  const [entry, setEntry] = useState<Entry>();
  return (
    <div class="paper-trial field">{entry ? <Active t={t} entry={entry} /> : <Welcome t={t} begin={setEntry} />}</div>
  );
}
showPage(t => <Field t={t} />);
