import { diffChars } from 'diff';
import { useMemo, useState } from 'preact/hooks';
import type { WebFormalization } from '../formalizationTypes';
import { t } from '../i18n';
import { Rich } from './richText';
import { maskLeanComments } from '../../../src/math/leanSyntax';

type Target = NonNullable<WebFormalization['revisionTargets']>[number];
export type HeaderEdit = { name: string; header: string };
export type RevisionDraft = { baseId: string; edits: HeaderEdit[] };

export function restoreRevision(value: unknown, selected: unknown): RevisionDraft | undefined {
  if (
    !value ||
    typeof value !== 'object' ||
    !('baseId' in value) ||
    typeof selected !== 'string' ||
    !selected ||
    value.baseId !== selected ||
    !('edits' in value)
  )
    return;
  const edits = value.edits;
  if (
    !Array.isArray(edits) ||
    !edits.length ||
    !edits.every(edit => edit && typeof edit.name === 'string' && typeof edit.header === 'string')
  )
    return;
  if (new Set(edits.map(edit => edit.name)).size !== edits.length) return;
  return { baseId: selected, edits };
}

export function revisionSource(item: WebFormalization) {
  return item.fixedDraft ?? item.report?.statement ?? item.compiled?.source ?? '';
}

/** Splice only the server's header ranges, always against the submitted version. */
export function revisedDraft(item: WebFormalization, edits: readonly HeaderEdit[]) {
  const source = revisionSource(item);
  const headers = new Map(edits.map(edit => [edit.name, edit.header]));
  const pieces: string[] = [];
  let cursor = 0;
  for (const target of item.revisionTargets ?? []) {
    const header = headers.get(target.name);
    if (header === undefined) continue;
    pieces.push(source.slice(cursor, target.start), header);
    cursor = target.end;
    headers.delete(target.name);
  }
  if (headers.size) throw new Error(t('无法定位修订的定理，请重新载入原稿。'));
  return pieces.join('') + source.slice(cursor);
}

type Issue = NonNullable<WebFormalization['draftReview']>['issues'][number];
type Suggestion = { start: number; end: number; replacement: string; issue: Issue };
type SuggestedHeader = { header: string; issues: Issue[] };
/** An expanded type or repeated quotation is useful feedback, but has no unique edit location. */
export function suggestedHeaders(item: WebFormalization) {
  const source = revisionSource(item);
  const suggestions = new Map<string, SuggestedHeader>();
  const review = item.draftReview;
  if (review?.verdict !== 'changes_requested') return suggestions;
  const masked = maskLeanComments(source);
  const grouped = new Map<Target, Suggestion[]>();
  for (const issue of review.issues) {
    const { leanFragment, replacement } = issue;
    if (!replacement || replacement === leanFragment) continue;
    const start = masked.indexOf(leanFragment);
    const end = start + leanFragment.length;
    if (start < 0 || masked.indexOf(leanFragment, start + 1) >= 0 || source.slice(start, end) !== leanFragment)
      continue;
    const target = item.revisionTargets?.find(range => start >= range.start && end <= range.end);
    if (!target) continue;
    const edits = grouped.get(target) ?? [];
    edits.push({ start, end, replacement, issue });
    grouped.set(target, edits);
  }
  for (const [target, edits] of grouped) {
    edits.sort((a, b) => a.start - b.start);
    if (edits.some((edit, i) => i > 0 && edit.start < edits[i - 1]!.end)) continue;
    let cursor = target.start;
    let header = '';
    for (const edit of edits) {
      header += source.slice(cursor, edit.start) + edit.replacement;
      cursor = edit.end;
    }
    suggestions.set(target.name, {
      header: header + source.slice(cursor, target.end),
      issues: edits.map(edit => edit.issue),
    });
  }
  return suggestions;
}

type RowProps = {
  name: string;
  original: string;
  suggestion?: SuggestedHeader;
  header?: string;
  onChange: (header: string) => void;
};

function StatementRow({ name, original, suggestion, header, onChange }: RowProps) {
  const [editing, setEditing] = useState(false);
  const [kept, setKept] = useState(false);
  const changed = header !== undefined;
  const proposed = !changed && !!suggestion && !kept;
  const expanded = editing || changed || proposed;
  const revised = header ?? suggestion?.header;
  const differences = useMemo(
    () => (editing || !revised ? undefined : diffChars(original, revised, { timeout: 20, maxEditLength: 500 })),
    [original, revised, editing],
  );
  return (
    <section class="revision-row" data-declaration={name}>
      <div class="formalize-section-head">
        <div class="formalize-actions">
          <strong translate={false}>{name}</strong>
          <span class="field-note">{changed ? t('已选用修订') : editing ? t('编辑中') : t('原稿已锁定')}</span>
        </div>
        <div class="formalize-actions">
          {proposed && !editing && (
            <button type="button" class="button" onClick={() => onChange(suggestion.header)}>
              {t('采纳建议')}
            </button>
          )}
          {kept && suggestion && !editing && !changed && (
            <button type="button" class="text-button" onClick={() => setKept(false)}>
              {t('查看建议')}
            </button>
          )}
          <button type="button" class="text-button" aria-expanded={editing} onClick={() => setEditing(!editing)}>
            {editing ? t('收起编辑') : t('手动修订')}
          </button>
          {expanded && (
            <button
              type="button"
              class="text-button"
              onClick={() => {
                setEditing(false);
                setKept(true);
                if (changed) onChange(original);
              }}
            >
              {t('保留原稿')}
            </button>
          )}
        </div>
      </div>
      {expanded && suggestion && (
        <details class="revision-reasons">
          <summary>{t('查看原题片段和修订依据')}</summary>
          {suggestion.issues.map(issue => (
            <div key={issue.leanFragment} translate={false}>
              <blockquote>
                <Rich text={issue.originalFragment} />
              </blockquote>
              <p>
                <Rich text={issue.explanation} />
              </p>
            </div>
          ))}
        </details>
      )}
      {expanded && (
        <div class="revision-comparison">
          <div>
            <p class="field-note">{t('原陈述')}</p>
            <pre translate={false}>
              {differences?.map(part => (part.added ? null : part.removed ? <del>{part.value}</del> : part.value)) ??
                original}
            </pre>
          </div>
          <div>
            <p class="field-note">{editing || changed ? t('修订后的陈述') : t('建议陈述')}</p>
            {editing ? (
              <textarea
                aria-label={t('修订 {0} 的陈述', name)}
                translate={false}
                spellcheck={false}
                rows={Math.min(16, Math.max(4, original.split('\n').length + 1))}
                value={header ?? original}
                onInput={event => {
                  const text = event.currentTarget.value;
                  onChange(original.includes('\r\n') ? text.replaceAll('\n', '\r\n') : text);
                }}
              />
            ) : (
              <pre translate={false}>
                {differences?.map(part => (part.removed ? null : part.added ? <ins>{part.value}</ins> : part.value)) ??
                  revised}
              </pre>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export function DraftRevision({
  item,
  edits,
  change,
  preview,
  disabled,
}: {
  item: WebFormalization;
  edits: HeaderEdit[];
  change: (next: HeaderEdit[]) => void;
  preview: () => void;
  disabled: boolean;
}) {
  const source = revisionSource(item);
  const suggestions = useMemo(() => suggestedHeaders(item), [item]);
  const targets = item.revisionTargets;
  if (!targets?.length) return null;
  return (
    <fieldset disabled={disabled} class="draft-revision">
      <legend>{t('逐条修订')}</legend>
      <p class="field-note">{t('只编辑定理陈述，保留名称。提交后会重新编译整份陈述并独立复核，另存为新记录。')}</p>
      {targets.map(({ name, start, end }) => {
        const original = source.slice(start, end);
        return (
          <StatementRow
            key={name}
            name={name}
            original={original}
            suggestion={suggestions.get(name)}
            header={edits.find(edit => edit.name === name)?.header}
            onChange={header => {
              const next = edits.filter(edit => edit.name !== name);
              if (header !== original) next.push({ name, header });
              change(next);
            }}
          />
        );
      })}
      {edits.length > 0 && (
        <div class="formalize-actions revision-actions">
          <button type="button" class="button button-primary" onClick={preview}>
            {t('预览整份修订稿')}
          </button>
          <span class="field-note" role="status">
            {t('已修订 {0} 条，共 {1} 条', edits.length, targets.length)}
          </span>
        </div>
      )}
    </fieldset>
  );
}
