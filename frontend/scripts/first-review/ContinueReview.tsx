import { useMemo, useRef, useState } from 'preact/hooks';
import type { Translate } from './frame';
import { premiseSample, reviewManuscript, states, variant, type Case } from './paperAnalysis';
import { groupedDefinitions, markable, type Mark } from './paperMarks';
import { restoreReplies, type PeerReply } from './paperPeer';
import { scopeLabels } from './paperPremises';
import { maxSource, type FunctionScope, type Span } from './paperTex';
import {
  defaults,
  describeAssumptions,
  describeRow,
  preview,
  readRecord,
  transferSummary,
  type Previous,
  type Preview,
  type Transfer,
} from './paperContinuity';

type Settings = { independent: boolean; scope: FunctionScope };
export type Applied = Settings & { kind: Case; source: string; peers?: PeerReply[]; plan: Preview };
type Draft = { previous: Previous; source: string; name?: string; example?: boolean; settings?: Settings };

const moved = (source: string) => '% v2\n\n' + source;
function example(kind: Case): Draft {
  const source = kind === 'identity' ? premiseSample.replace('=4y', '=3y') : variant(kind);
  const marks: Mark[] =
    kind === 'identity' ? groupedDefinitions(markable(source), source)[0]!.map(at => ({ at, role: 'definition' })) : [];
  const independent = kind === 'identity';
  const analysis = reviewManuscript(kind, source, independent, marks, 'fixed');
  const i = kind === 'identity' ? 0 : 2;
  const item = analysis.findings[i]!;
  const replacement = kind === 'identity' ? item.at.text.replace('=3y', '=4y') : item.replacement!;
  const note = { identity: 'a − b = 2y', mesh: 'f ≡ 0, ε = 1/48', columns: 'l ≥ j + 2' }[kind];
  const previous = readRecord({
    source,
    kind,
    independent,
    analysis,
    responses: { [i]: { choice: 'revise', replacement, note } },
  });
  return { previous, source: moved(source), example: true };
}

export function TransferList({
  transfer,
  t,
  locate,
}: {
  transfer: Transfer;
  t: Translate;
  locate: (at: Span) => void;
}) {
  return (
    <div class="transfer-list">
      {transfer.rows.map((row, i) => {
        const { label, result } = describeRow(row, t);
        const done = row.reason === 'kept' || row.reason === 'written';
        const at = row.after;
        return (
          <div key={i} class="transfer-entry">
            <div>
              <strong>{label}</strong>
              <span class={done ? 'supported' : 'gap'}>{result}</span>
            </div>
            {at ? (
              <button class="plain" onClick={() => locate(at)}>
                L{row.before.line} → L{at.line} · <code>{at.text}</code> ↗
              </button>
            ) : (
              <p>
                L{row.before.line} · <code>{row.before.text}</code>
              </p>
            )}
            {at && row.before.text !== at.text && (
              <small>
                {t('原句', 'Earlier')} · <code>{row.before.text}</code>
              </small>
            )}
            {row.decision?.choice === 'revise' && row.reason !== 'written' && (
              <small>
                {t('上次修订', 'Earlier edit')} · <code>{row.decision.replacement}</code>
              </small>
            )}
            {row.decision?.note && (
              <small>
                {t('上次批注', 'Earlier note')} · {row.decision.note}
              </small>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function locateSource(field: HTMLTextAreaElement, source: string, at: Span) {
  const start = source.slice(0, at.start).replace(/\r\n?/gu, '\n').length;
  field.focus();
  field.setSelectionRange(start, start + at.text.replace(/\r\n?/gu, '\n').length);
  field.scrollTop = Math.max(0, at.line - 3) * parseFloat(getComputedStyle(field).lineHeight);
  field.scrollIntoView({ block: 'center' });
}

type Props = {
  kind: Case;
  current?: Previous;
  demo: boolean;
  t: Translate;
  cancel: () => void;
  apply: (state: Applied) => void;
};
export function ContinueReview({ kind, current, demo, t, cancel, apply }: Props) {
  const [draft, setDraft] = useState<Draft>(() =>
    demo || !current ? example(kind) : { previous: current, source: current.source },
  );
  const [problem, setProblem] = useState<'record' | 'source'>();
  const [busy, setBusy] = useState(false);
  const serial = useRef(0);
  const editor = useRef<HTMLTextAreaElement>(null);
  const { previous, source } = draft;
  const { independent, scope } = draft.settings ?? defaults(previous, source);
  const plan = useMemo(() => preview(previous, source, { independent, scope }), [previous, source, independent, scope]);
  const { transfer, analysis } = plan;
  const { issue, findings } = analysis;
  const peers =
    previous.source === source && independent === previous.independent && scope === previous.scope
      ? previous.peers
      : undefined;
  const focus = transfer.rows.find(row => row.decision && row.after)?.after;
  const result = findings.find(f => f.at.start === focus?.start);
  const names = {
    identity: t('多项式恒等式', 'Polynomial identities'),
    mesh: t('梯形公式', 'Trapezoidal rule'),
    columns: t('递推下标', 'Recurrence indices'),
  };
  function update(next: Draft) {
    serial.current++;
    setDraft(next);
    setProblem(undefined);
    setBusy(false);
  }
  function replace(text: string) {
    update({ ...draft, source: text, settings: undefined });
  }
  async function open(file: File, type: 'record' | 'source') {
    const id = ++serial.current;
    setBusy(true);
    setProblem(undefined);
    try {
      if (file.size > (type === 'record' ? 16 * 1024 * 1024 : 4 * maxSource)) throw Error('size');
      const s = new TextDecoder('utf-8', { fatal: true, ignoreBOM: type === 'source' }).decode(
        await file.arrayBuffer(),
      );
      if (id !== serial.current) return;
      if (type === 'record') {
        const raw = JSON.parse(s);
        const saved = readRecord(raw);
        if (raw.peers !== undefined) {
          const analysis = reviewManuscript(
            saved.kind,
            saved.source,
            saved.independent,
            saved.marks,
            saved.scope,
            saved.textConditions,
            saved.challenge,
          );
          saved.peers = await restoreReplies(
            { source: saved.source, kind: saved.kind, independent: saved.independent, analysis },
            raw.peers,
          );
          if (id !== serial.current) return;
        }
        update({ previous: saved, source: saved.source, name: file.name });
      } else {
        if (!s.trim() || s.length > maxSource || s.includes('\0')) throw Error('source');
        replace(s);
      }
    } catch {
      if (id === serial.current) {
        setProblem(type);
        setBusy(false);
      }
    }
  }
  function upload(type: 'record' | 'source') {
    const record = type === 'record';
    return (
      <label class="upload">
        {record ? t('打开上次记录 JSON', 'Open review JSON') : t('打开新稿 .tex', 'Open new .tex')}
        <input
          type="file"
          accept={record ? '.json,application/json' : '.tex,.txt,text/plain'}
          onChange={e => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (file) void open(file, type);
          }}
        />
      </label>
    );
  }
  function locate(at: Span) {
    locateSource(editor.current!, source, at);
  }
  const label = draft.name ?? (draft.example ? t('内置示例', 'Example') : t('当前稿', 'Current draft'));
  return (
    <>
      <div class="intro">
        <h1>{t('接续上次复核', 'Continue a review')}</h1>
        <p>
          {t(
            '先打开上次下载的完整记录，再放入新稿。选择接续后，才会把标注和意见带入复核页。',
            'Open the last review JSON and load your new manuscript. Review the matches before applying them.',
          )}
        </p>
      </div>
      <div class="spread detail manuscript continuity">
        <section class="sheet">
          <div class="row">
            <h2>{t('上次记录', 'Earlier review')}</h2>
            {upload('record')}
          </div>
          <p class="transfer-file">
            {label} · {names[previous.kind]}
          </p>
          <details>
            <summary>{t('查看上次原稿', 'Show earlier source')}</summary>
            <pre>{previous.source}</pre>
          </details>
          <div class="tabs">
            {current && previous !== current && (
              <button onClick={() => update({ previous: current, source: current.source })}>
                {t('使用当前稿', 'Use current draft')}
              </button>
            )}
            {!draft.example && <button onClick={() => update(example(kind))}>{t('试用示例', 'Try example')}</button>}
          </div>
          {problem && (
            <p role="alert">
              {problem === 'record'
                ? t(
                    '无法读取这份记录。请使用复核页下载的「完整记录 JSON」。',
                    'Could not read this record. Select a Record JSON download from the review page.',
                  )
                : t('请打开 32,000 字符以内的 UTF-8 文本文件。', 'Choose a UTF-8 file of up to 32,000 characters.')}
            </p>
          )}
          <div class="row new-version">
            <h2>{t('新稿', 'New manuscript')}</h2>
            {upload('source')}
          </div>
          <textarea
            class="manuscript-source"
            aria-label={t('新稿 LaTeX', 'New LaTeX')}
            ref={editor}
            rows={previous.kind === 'identity' ? 5 : 10}
            value={source}
            spellcheck={false}
            onInput={e => replace(e.currentTarget.value)}
          />
          <div class="mark-actions">
            <button onClick={() => replace(previous.source)}>{t('用上次原稿', 'Earlier source')}</button>
            {previous.updated && (
              <button onClick={() => replace(previous.updated!)}>{t('用上次修订稿', 'Earlier revision')}</button>
            )}
            {draft.example && (
              <button onClick={() => replace(moved(previous.source))}>{t('只移行', 'Shift lines')}</button>
            )}
            {draft.example && previous.kind === 'identity' && (
              <>
                <button onClick={() => replace(moved(previous.source.replace('b=x-y', 'b=x-2y')))}>
                  {t('改动定义', 'Change a definition')}
                </button>
                <button onClick={() => replace(previous.source + '\n$(a-b)^2=3y^2$')}>
                  {t('重复末式', 'Repeat last equation')}
                </button>
              </>
            )}
            {draft.example && previous.kind === 'mesh' && (
              <button onClick={() => replace(previous.source.replace('$M>0$,', ''))}>
                {t('去掉 M>0', 'Remove M>0')}
              </button>
            )}
          </div>
          {previous.kind === 'identity' && (
            <label class="identity-intent">
              <input
                type="checkbox"
                checked={independent}
                onChange={e => update({ ...draft, settings: { independent: e.currentTarget.checked, scope } })}
              />
              {t('确认代入定义后的变量可独立取值', 'Confirm independent inputs after substitution')}
            </label>
          )}
          {previous.kind === 'mesh' && (
            <label>
              {t('步长条件的保证对象', 'Scope of the mesh guarantee')}
              <select
                value={scope}
                onChange={e =>
                  update({ ...draft, settings: { scope: e.currentTarget.value as FunctionScope, independent } })
                }
              >
                {(Object.keys(scopeLabels) as FunctionScope[]).map(value => (
                  <option key={value} value={value}>
                    {t(...scopeLabels[value])}
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>
        <section class="paper" aria-busy={busy}>
          <h2>{t('接续预览', 'Review matches')}</h2>
          {issue ? (
            <p role="alert">{t(...issue)}</p>
          ) : (
            <>
              <p class="review-status" role="status">
                {transferSummary(transfer, t)}
              </p>
              <p class="fine">{describeAssumptions(transfer, t)}</p>
              <TransferList transfer={transfer} locate={locate} t={t} />
              {!transfer.rows.length && (
                <p>
                  {t(
                    '上次记录中没有逐式标注或作者意见。可以继续复核原稿和取值设置。',
                    'There are no earlier annotations or comments. You can resume with the source and its settings.',
                  )}
                </p>
              )}
              {result && (
                <div class="reading-steps">
                  <strong>
                    {t('新稿重算', 'Recalculated')} · L{result.at.line} · {t(...states[result.status])}
                  </strong>
                  <p>{t(...result.reason)}</p>
                </div>
              )}
              {transfer.rows.some(r => r.reason !== 'kept' && r.reason !== 'written') && (
                <p class="fine">
                  {t(
                    '需重看的决定已暂停。无法定位的批注保存在接续对照中。',
                    'Decisions needing review are paused. Unmatched notes stay in the comparison.',
                  )}
                </p>
              )}
            </>
          )}
          {!!previous.peers?.length && (
            <p class="fine">
              {peers
                ? t('原稿和设置一致，带回合作者回执。', 'Same manuscript and settings. Replies will be restored.')
                : t(
                    '旧回执对应上次原稿和设置，请在旧记录中查看。',
                    'The original record holds replies for its own text and settings.',
                  )}
            </p>
          )}
          <div class="row read-actions">
            <button
              class="primary"
              disabled={busy || (!!issue && !analysis.marks?.length) || !!problem}
              onClick={() => apply({ kind: previous.kind, source, plan, independent, scope, peers })}
            >
              {t('接续到新稿', 'Apply and review')}
            </button>
            <button class="plain" onClick={cancel}>
              {t('返回复核页', 'Back to review')}
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
