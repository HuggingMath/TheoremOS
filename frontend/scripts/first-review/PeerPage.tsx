import { useState } from 'preact/hooks';
import { useReviewClock } from '../author-study/ReviewTimer';

declare const FIELD_TIMING: boolean;
import { save, showPage, type Translate } from './frame';
import { initialLabels, verdicts, type Initial, type Verdict, type PeerReply, type PeerPacket } from './paperPeer';
import { checkReading, strictConvex } from './paperContext';
import { labels } from './paperPremises';
import { replayPoint } from './paperPoint';
import { Excerpts } from './PeerExcerpt';

const packet: PeerPacket = JSON.parse(document.getElementById('peer-data')!.textContent!);
const { target, opinion, author } = packet;
const replyId = crypto.randomUUID();

function Recalculate({ t }: { t: Translate }) {
  const [point, setPoint] = useState(opinion.point ?? {});
  const [panels, setPanels] = useState('1');
  const strict = opinion.lemma === 'strict_counterexample';
  if (strict || opinion.lemma === 'fixed_counterexample') {
    const valid = /^[1-9]\d{0,6}$/u.test(panels);
    const error = strict && valid ? '1/' + 96n * BigInt(panels) ** 2n : '0';
    const manual = packet.quotes?.some(q => !strict || q.reading !== strictConvex);
    return (
      <div class="peer-compute">
        <strong>
          {strict
            ? t('重算严格凸二次函数的误差', 'Check the strictly convex quadratic')
            : t('重算零函数的误差', 'Check the zero function')}
        </strong>
        <p>{strict ? 'f(x) = x²/16' : 'f ≡ 0'} · [0,1] · M = 1 · ε = 1/48</p>
        {strict && <p>f″ = 1/8 · E = 1/(96N²)</p>}
        <label>
          {t('分段数 N', 'Panel count N')}
          <input inputMode="numeric" value={panels} onInput={e => setPanels(e.currentTarget.value)} />
        </label>
        <p aria-live="polite">
          {valid
            ? 'E = ' + error + ' ≤ 1/48 · h = ' + (panels === '1' ? '1 > 1/2' : '1/' + panels + ' ≤ 1/2')
            : t('请输入 1 至 9999999 之间的整数。', 'Enter a positive integer up to 9999999.')}
        </p>
        {valid && (
          <p class="fine">
            {panels === '1' && manual
              ? t(
                  '误差达标，步长超出限制。还需核对函数是否满足其余题设。',
                  'The error meets the tolerance but the step is large. Check the function against the remaining assumptions.',
                )
              : panels === '1'
                ? t(
                    '误差达标，步长超出限制。这个网格给出了反例。',
                    'The error meets the tolerance while the step is too large. This mesh is a counterexample.',
                  )
                : t(
                    '误差和步长都达标。这个网格无法推翻逆命题。',
                    'This mesh meets both bounds and gives no counterexample to the converse.',
                  )}
          </p>
        )}
      </div>
    );
  }
  if (
    !opinion.expression ||
    !opinion.point ||
    !Object.keys(opinion.point).length ||
    !replayPoint(opinion.expression, opinion.point)
  )
    return null;
  const result = replayPoint(opinion.expression, point);
  return (
    <div class="peer-compute">
      <strong>{t('代入左右两边', 'Evaluate both sides')}</strong>
      <div class="peer-values">
        {Object.entries(point).map(([key, value]) => (
          <label key={key}>
            {key}
            <input
              aria-label={key}
              value={value}
              maxLength={98}
              onInput={e => setPoint({ ...point, [key]: e.currentTarget.value })}
            />
          </label>
        ))}
      </div>
      <p aria-live="polite">
        <strong>{result ?? t('请输入整数或分数，如 3/2。', 'Enter integers or fractions such as 3/2.')}</strong>
      </p>
      {result &&
        packet.quotes?.map((q, i) => {
          const state = checkReading(q.reading, point);
          return (
            <p key={i} class={state} aria-live="polite">
              {t('本次代入', 'Current values')} · L{q.line} · {q.reading || t('文字题设', 'Text assumption')} ·{' '}
              {t(...labels[state])}
            </p>
          );
        })}
      <p class="fine">
        {t(
          '改值后请另行核对上面的条件。回执只记录你的文字与选择。',
          'Check the assumptions again after changing values. The reply records only your judgments and notes.',
        )}
      </p>
      <button class="plain" onClick={() => setPoint(opinion.point!)}>
        {t('恢复取值', 'Reset values')}
      </button>
    </div>
  );
}
// Many conditions on one manuscript line may play the same role. Keep each
// original in the excerpt and summarize repeated labels once with their lines.
function premiseRows(t: Translate) {
  const groups = new Map<string, { label: string; message: string; lines: Set<number> }>();
  for (const p of opinion.premises ?? []) {
    const label = t(...p.label);
    const message = t(...p.message);
    const key = label + ' · ' + message;
    const row = groups.get(key) ?? { label, message, lines: new Set<number>() };
    if (p.line) row.lines.add(p.line);
    groups.set(key, row);
  }
  return [...groups.values()];
}
function Evidence({ t }: { t: Translate }) {
  return (
    <section class="sheet peer-evidence">
      <h2>
        {t('原复核意见', 'Original review')} · {t(...opinion.status)}
      </h2>
      <p>{t(...opinion.reason)}</p>
      {opinion.reading && <pre>{opinion.reading}</pre>}
      {opinion.point && Object.keys(opinion.point).length > 0 && (
        <p>
          {opinion.rejected ? t('已排除这组取值', 'This substitution is ruled out') : t('原取值', 'Original values')} ·{' '}
          {Object.entries(opinion.point)
            .map(([k, v]) => k + ' = ' + v)
            .join(' · ')}
        </p>
      )}
      {packet.quotes?.length && <strong>{t('原复核所用前提', 'Original premise checks')}</strong>}
      {premiseRows(t).map((p, i) => (
        <p class="peer-premise" key={i}>
          <strong>{p.label}</strong> {p.message}
          {p.lines.size > 0 &&
            ' · ' +
              [...p.lines]
                .sort((a, b) => a - b)
                .map(line => 'L' + line)
                .join(', ')}
        </p>
      ))}
      {opinion.conditional && (
        <div class="conditional-result">
          <strong>{t('按所列条件重新核对', 'Recheck under the listed conditions')}</strong>
          {opinion.conditional.map((line, i) => (
            <p key={i}>{t(...line)}</p>
          ))}
        </div>
      )}
      {opinion.lemma && (
        <p class="fine">
          {t('参考引理', 'Reference lemma')} · {opinion.lemma}
        </p>
      )}
      <Recalculate t={t} />
      {author && (
        <div class="reading-steps">
          <strong>
            {t('作者意见', 'Author note')}
            {author.choice ? ' · ' + t(...author.choice) : ''}
          </strong>
          {author.note && <p>{author.note}</p>}
          {author.replacement && <pre>{author.replacement}</pre>}
        </div>
      )}
    </section>
  );
}
function TimedPage({ t }: { t: Translate }) {
  const { display, stop, resume, read } = useReviewClock();
  return (
    <>
      <div class="row">
        <strong>
          {t('本次前台用时', 'Active time')} · {Math.floor(display.seconds)} s
        </strong>
        <button onClick={display.running ? stop : resume}>
          {display.running ? t('暂停计时', 'Pause') : t('继续计时', 'Resume')}
        </button>
      </div>
      <div hidden={!display.running}>
        <PeerPage t={t} elapsed={() => Math.round(read().seconds * 1000)} />
      </div>
    </>
  );
}
function Reader({ t }: { t: Translate }) {
  const [timed, choose] = useState<boolean>();
  if (timed === undefined)
    return (
      <section class="sheet">
        <h1>{t('复核合作者的一步推导', 'Check one step for a coauthor')}</h1>
        <p>
          {t(
            '可选记录从打开节选到初判、再到下载回执的前台用时。计时会随回执交给作者，作者可在试用反馈中分享你的用时与选择。',
            'You can include time to the first judgment and to downloading your reply. The author can share your times and choices in their study receipt.',
          )}
        </p>
        <div class="row read-actions">
          <button onClick={() => choose(false)}>{t('直接复核', 'Review without timing')}</button>
          <button onClick={() => choose(true)}>{t('计时复核', 'Review with timing')}</button>
        </div>
      </section>
    );
  return timed ? <TimedPage t={t} /> : <PeerPage t={t} />;
}
function PeerPage({ t, elapsed }: { t: Translate; elapsed?: () => number }) {
  const [first, setFirst] = useState<Initial>();
  const [firstNote, setFirstNote] = useState('');
  const [open, setOpen] = useState(false);
  const [firstMs, setFirstMs] = useState<number>();
  const [saved, setSaved] = useState<PeerReply>();
  const [verdict, setVerdict] = useState<Verdict>();
  const [reason, setReason] = useState('');
  function download() {
    if (!first || !verdict || !open || !reason.trim()) return;
    const reply: PeerReply = saved ?? {
      format: 'theoremos.peer-reply.1',
      review: packet.review,
      start: packet.start,
      line: target.line,
      id: replyId,
      first,
      firstNote,
      verdict,
      reason,
      authorShown: !!author,
      ...(elapsed && firstMs !== undefined ? { timing: { firstMs, totalMs: elapsed() } } : {}),
    };
    if (elapsed) setSaved(reply);
    save('Reply-L' + target.line + '-' + replyId.slice(0, 8) + '.json', JSON.stringify(reply, null, 2) + '\n');
  }
  return (
    <div class="peer-reader">
      <div class="intro">
        <h1>{t('这一步成立吗？', 'Does this step hold?')}</h1>
        <p>
          {t(
            '先按列出的条件判断原式，再对照复核意见。',
            'Judge the statement under the listed assumptions before reading the review.',
          )}
        </p>
      </div>
      <div class="spread detail manuscript">
        <section class="sheet">
          <h2>
            {t('原稿节选', 'Manuscript excerpt')} · L{target.line}
          </h2>
          <Excerpts content={packet} t={t} />
          <p class="fine">
            {t(
              '节选只列出本步引用的公式与读法。条件不足时，可选择暂不能判断。',
              'Only cited expressions and readings are shown. Choose Undecided if context is missing.',
            )}
          </p>
          {open && first && (
            <div class="reading-steps">
              <strong>
                {t('初判', 'Initial judgment')} · {t(...initialLabels[first])}
              </strong>
              {firstNote && <p>{firstNote}</p>}
            </div>
          )}
        </section>
        {!open ? (
          <section class="paper">
            <h2>{t('你的初判', 'Your independent judgment')}</h2>
            <div class="tabs decisions">
              {(Object.keys(initialLabels) as Initial[]).map(key => (
                <button key={key} aria-pressed={first === key} onClick={() => setFirst(key)}>
                  {t(...initialLabels[key])}
                </button>
              ))}
            </div>
            <label>
              {t('初判理由（可选）', 'Initial reasoning (optional)')}
              <textarea
                rows={3}
                maxLength={4000}
                value={firstNote}
                onInput={e => setFirstNote(e.currentTarget.value)}
              />
            </label>
            <p class="fine">
              {t('查看后，本次初判会保留在回执中。', 'Opening the review fixes this first judgment in your reply.')}
            </p>
            <button
              class="primary"
              disabled={!first}
              onClick={() => {
                setFirstMs(elapsed?.());
                setOpen(true);
              }}
            >
              {t('锁定初判，查看意见', 'Lock judgment and read review')}
            </button>
          </section>
        ) : (
          <div class="peer-after">
            <Evidence t={t} />
            <section class="paper">
              <h2>{t('你是否认可这条复核意见？', 'Do you agree with the review?')}</h2>
              <div class="tabs decisions">
                {(Object.keys(verdicts) as Verdict[]).map(key => (
                  <button key={key} aria-pressed={key === verdict} disabled={!!saved} onClick={() => setVerdict(key)}>
                    {t(...verdicts[key])}
                  </button>
                ))}
              </div>
              <label>
                {t('给作者的理由或所缺条件', 'Reason or missing condition for the author')}
                <textarea
                  rows={4}
                  readOnly={!!saved}
                  value={reason}
                  maxLength={4000}
                  onInput={e => setReason(e.currentTarget.value)}
                />
              </label>
              <p class="fine">
                {t(
                  elapsed
                    ? '计时回执包含选择、文字、匹配编号和用时，首次下载后锁定。请只交给作者。'
                    : '请将下载的 JSON 交给作者。回执包含初判、回应、两段文字及匹配编号。',
                  elapsed
                    ? 'Your choices, notes, identifiers and times are locked at first download. Return this file only to the author.'
                    : 'Return the JSON to the author. It contains both judgments, notes and matching identifiers.',
                )}
              </p>
              <button class="primary" disabled={!verdict || !reason.trim()} onClick={download}>
                {t('下载合作者回执', 'Download reply')}
              </button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
showPage(t => (FIELD_TIMING ? <Reader t={t} /> : <PeerPage t={t} />));
