import { useMemo, useState } from 'preact/hooks';
import { save, type Translate } from './frame';
import {
  editProposal,
  actionName,
  audiences,
  audienceName,
  counts,
  kindName,
  preference,
  readerProof,
  type Audience,
  type Author,
  type Decision,
  type Respond,
} from './texAuthor';
import { concerns, issuesOnly, issueName, type Concern, type Manuscript } from './texIssues';
import { locationText, siteOf, type Proposal, type Reading } from './texProof';
import { outcome } from './texEvidence';
import { explanationText, expandOmission, type Explanation } from './texGaps';

import type { Judgment } from './argument';

export function AuthorBar({
  doc,
  level,
  setLevel,
  jump,
  t,
}: {
  doc: Manuscript;
  level: Audience;
  setLevel: (a: Audience) => void;
  jump: (f: Concern) => void;
  t: Translate;
}) {
  const items = useMemo(() => concerns(doc, t), [doc, t]);
  const pending = items.filter(i => i.kind === 'manual').length;
  return (
    <div class="author-bar">
      <div class="row">
        <div class="row audience" role="group" aria-label={t('面向读者', 'Audience')}>
          <span>{t('面向读者', 'Audience')}</span>
          {audiences.map(a => (
            <button key={a} aria-pressed={level === a} onClick={() => setLevel(a)}>
              {audienceName(a, t)}
            </button>
          ))}
        </div>
        <button onClick={() => save('Issues.md', issuesOnly(doc, t))}>
          {t('下载全稿疑点', 'Download issues only')}
        </button>
      </div>
      <div class="row author-issues">
        <strong>
          {t('全稿疑点', 'Issues')} · {items.length - pending}
          {pending > 0 && '　' + issueName('manual', t) + ' · ' + pending}
        </strong>
        {items.map((item, i) =>
          item.which === undefined ? (
            <span key={i}>
              {locationText(item.at)} · {t('未配对', 'Unpaired')}
            </span>
          ) : (
            <button key={i} onClick={() => jump(item)}>
              {locationText(item.at)} · {issueName(item.kind, t)}
            </button>
          ),
        )}
        {!items.length && (
          <span>{t('已读取的线性式和引用均有依据。', 'The extracted claims and citations check out.')}</span>
        )}
      </div>
    </div>
  );
}

export function Ledger({
  author,
  download,
  restore,
  busy,
  message,
  t,
}: {
  author: Author;
  download: () => void;
  restore: (file: File) => void;
  busy: boolean;
  message: string;
  t: Translate;
}) {
  const { entries } = author;
  const total = counts(entries);
  return (
    <details class="author-ledger">
      <summary>
        {t('作者记录', 'Author decisions')} · {entries.length}
      </summary>
      <div class="row">
        <span>
          {(['accept', 'manual', 'decline', 'intentional'] as const)
            .map(a => actionName(a, t) + ' ' + total[a])
            .join('　')}
        </span>
        <button disabled={busy} onClick={download}>
          {t('下载记录', 'Save decisions')}
        </button>
        <label class="upload">
          {t('恢复记录', 'Restore decisions')}
          <input
            type="file"
            accept=".json"
            aria-label={t('恢复记录', 'Restore decisions')}
            disabled={busy || !!entries.length}
            onChange={e => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (file) restore(file);
            }}
          />
        </label>
      </div>
      <p class="fine">
        {t(
          '记录只含版本摘要、位置、读者和操作。下次先打开对应版本的 .tex，再恢复记录。行列按操作发生时的稿件计算。',
          'The record contains a revision digest, locations, audience and actions. Open the matching .tex first, then restore the record. Positions refer to each edit at the time it was made.',
        )}
      </p>
      {message && <p role="status">{message}</p>}
      {entries.length > 0 && (
        <ol>
          {entries.map((e, i) => (
            <li key={i}>
              {t('第 ', 'Passage ')}
              {e.passage}
              {t(' 段', '')} · L{e.line}:{e.column} · {kindName(e.kind, t)} · {actionName(e.action, t)} ·{' '}
              {audienceName(e.audience, t)}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

type SuggestionProps = {
  r: Reading;
  row: Judgment;
  p: Proposal;
  kind: Decision['kind'];
  respond: Respond;
  t: Translate;
};
function Suggestion({ r, row, p, kind, respond, t }: SuggestionProps) {
  const [edit, setEdit] = useState(false);
  const [value, write] = useState(p.change.after);
  const manual = edit && value !== p.change.after;
  const preview = useMemo(() => (manual ? editProposal(r, row, p, value) : p.next), [manual, r, row, p, value]);
  const valid = !!preview;
  const message = preview
    ? outcome(preview, t)
    : t(
        '改写未通过复核。请保留原引用和推导结构，或使用「编辑全文」。',
        'Edit could not be verified. Keep the citations and structure or use Edit full text.',
      );
  const label =
    kind === 'wording'
      ? t('替换省略句', 'Replace the cue')
      : kind === 'comparison'
        ? t('只改比较符', 'Change the comparison')
        : t('在原引用后补入', 'Append to the citation');
  return (
    <div class="argument-fix">
      <strong>{label}</strong>
      {edit ? (
        <textarea
          aria-label={t('改写建议内容', 'Edited replacement')}
          value={value}
          onInput={e => write(e.currentTarget.value)}
          spellcheck={false}
        />
      ) : (
        <pre>
          {p.change.before && kind !== 'wording' ? p.change.before + '   →   ' : ''}
          {p.change.after}
        </pre>
      )}
      <div class="row">
        <button
          class="primary"
          disabled={!valid}
          onClick={() => respond(manual ? 'manual' : 'accept', kind, row.step.line, p.point, preview?.source)}
        >
          {manual
            ? t('应用改写', 'Apply my edit')
            : kind === 'wording'
              ? t('展开到副本', 'Expand in copy')
              : t('应用到副本', 'Apply to copy')}
        </button>
        <button
          onClick={() => {
            write(p.change.after);
            setEdit(!edit);
          }}
        >
          {edit ? t('取消改写', 'Cancel edit') : t('改写建议', 'Edit suggestion')}
        </button>
        <button class="plain" onClick={() => respond('decline', kind, row.step.line, p.point)}>
          {t('拒绝建议', 'Decline')}
        </button>
      </div>
      <p class={valid ? 'fine' : 'different'}>
        {t('预检', 'Preview')} · {message}
      </p>
    </div>
  );
}
export function Advice({
  r,
  row,
  fix,
  note,
  author,
  respond,
  t,
}: {
  r: Reading;
  row: Judgment;
  fix?: Proposal;
  note?: Explanation;
  author: Author;
  respond: Respond;
  t: Translate;
}) {
  const site = siteOf(r, row.step.line);
  const choice = preference(r, row, author.entries);
  const level = author.audience;
  const expanded = useMemo(() => !choice && note && expandOmission(r, row, note), [r, row, note, choice]);
  const kind = note ? 'wording' : row.status === 'gap' ? 'citation' : 'comparison';
  const at = site.cue ?? fix?.point ?? site;
  if (choice)
    return (
      <div class="author-choice">
        <strong>{actionName(choice, t)}</strong>
        <span>
          {note
            ? t('本步已核实。', 'The step is justified.')
            : t('疑点仍列在报告中。', 'The issue stays in the report.')}
        </span>
        <button onClick={() => respond('restore', kind, row.step.line, at)}>
          {t('恢复提示', 'Restore suggestion')}
        </button>
      </div>
    );
  if (fix) return <Suggestion {...{ r, row, p: fix, kind, respond, t }} />;
  if (!note) return null;
  const proposal = expanded ? <Suggestion {...{ r, row, p: expanded, kind, respond, t }} /> : null;
  return (
    <div class="author-advice">
      <div class="row">
        <strong>{t('写作建议 · 可选', 'Optional writing advice')}</strong>
        <button onClick={() => respond('intentional', 'wording', row.step.line, at)}>
          {t('标为有意省略', 'Mark intentional')}
        </button>
      </div>
      {level !== 'expert' && <p>{explanationText(note, t)}</p>}
      <pre class="cue-math">{readerProof(r, note, level, t)}</pre>
      {level === 'expert' && proposal ? (
        <details>
          <summary>{t('查看可选改写', 'Show optional rewrite')}</summary>
          {proposal}
        </details>
      ) : (
        proposal
      )}
      {!note.direct && !expanded && (
        <p class="fine">{t('可参照推导手动编辑全文。', 'Use the derivation above to edit the text manually.')}</p>
      )}
    </div>
  );
}
