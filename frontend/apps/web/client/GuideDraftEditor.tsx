import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { locale } from '../i18nLocale';
import {
  guideAnswer,
  guideBody,
  guidePassage,
  workedExample,
  firstCheck,
  guideEvidence,
  guideParts,
  guideQuestion,
  type GuideContext,
  type GuideCorrections,
  type GuideDraft,
} from './guideDraft';
import { explanationKinds, guideKinds, type ExplanationKind } from './readerThreads';
import type { openDiscussion } from './readerSession';
import { modelChoice, ReadingModel, type ModelAccess, type Settings } from './ReadingModel';
import { guideFocus, guideSourceIndex } from './guideSources';
import { RichProse } from './richText';

const en = locale === 'en';
const tr = (zh: string, english: string) => (en ? english : zh);
const title = (kind: ExplanationKind) => explanationKinds[kind][en ? 1 : 0];

type ParagraphProps = {
  kind: ExplanationKind;
  preview?: boolean;
  text: string;
  source: string[];
  work: GuideContext['work'];
  tasks?: GuideContext['tasks'];
};

function SourcePreview({ rows, line }: { rows: string[]; line: number }) {
  const start = Math.max(0, line - 2);
  return (
    <div class="guide-original">
      {rows.slice(start, line + 2).map((row, i) => (
        <div key={start + i} class={start + i + 1 === line ? 'guide-highlight' : ''}>
          <span>L{start + i + 1}</span>
          <code>{row}</code>
        </div>
      ))}
      <a href={'#L' + line}>
        {tr('在完整源码中查看', 'Open in full source')} L{line} ↗
      </a>
    </div>
  );
}

export function FirstCheck({
  question,
  hint,
  report,
  preview,
}: {
  question: string;
  hint: string;
  report: string;
  preview?: boolean;
}) {
  return (
    <div class="guide-check">
      <RichProse text={question} />
      <details open={preview}>
        <summary>{tr('第一步提示', 'First hint')}</summary>
        <RichProse text={hint} />
      </details>
      <strong>{tr('反馈什么', 'What to report')}</strong>
      <RichProse text={report} />
    </div>
  );
}

export function GuideParagraph({ text, source, work, tasks, kind, preview }: ParagraphProps) {
  const [selected, setSelected] = useState<number>();
  const link = /\n\n\[[^\]\n]*\]\(#work-([\w-]+)\)$/u.exec(text);
  const task = link && tasks?.find(t => t.key === link[1]);
  const { prose, lines: cited, statement, topic } = guidePassage(link ? text.slice(0, link.index) : text);
  const lines = cited.filter(n => !!source[n - 1]?.trim());
  const example = kind === 'example' ? workedExample(prose) : undefined;
  const check = kind === 'firstStep' ? firstCheck(prose) : undefined;
  return (
    <>
      {example ? (
        <div class="guide-example">
          <strong>{tr('先试一试', 'Try it')}</strong>
          <RichProse text={example.question} />
          <details open={preview}>
            <summary>{tr('查看计算过程和结论', 'Show the calculation and conclusion')}</summary>
            <RichProse text={example.calculation} />
            <strong>{tr('这说明什么', 'What it shows')}</strong>
            <RichProse text={example.conclusion} />
          </details>
        </div>
      ) : check ? (
        <FirstCheck {...check} preview={preview} />
      ) : (
        <RichProse text={prose} />
      )}
      {(lines.length > 0 || statement || topic || task) && (
        <div class="reader-links guide-references">
          {statement && <a href="#claim">{tr('原命题', 'Statement')}</a>}
          {topic && (
            <a href={'#work-' + work}>
              {work === 'discussion' ? tr('题目讨论', 'Discussion') : tr('相关问题', 'Related question')}
            </a>
          )}
          {lines.map(line => (
            <button
              key={line}
              type="button"
              aria-expanded={selected === line}
              onClick={() => setSelected(selected === line ? undefined : line)}
            >
              {selected === line ? tr('收起', 'Hide') : tr('对照原文', 'Compare source')} L{line}
            </button>
          ))}
          {task && (
            <a href={'#work-' + task.key}>
              {tr('查看任务', 'View task')} · {task.title} →
            </a>
          )}
        </div>
      )}
      {selected && lines.includes(selected) && <SourcePreview rows={source} line={selected} />}
    </>
  );
}

type Props = {
  context: GuideContext;
  session: Awaited<ReturnType<typeof openDiscussion>>;
  draft: GuideDraft;
  saving: boolean;
  change: (next: GuideDraft) => void;
  generating: (busy: boolean) => void;
};

export function GuideDraftEditor({ context, session, draft, saving, change, generating }: Props) {
  const [access, setAccess] = useState<ModelAccess>();
  const [settings, setSettings] = useState<Settings>({ providerId: '', model: '', key: '' });
  const [config, setConfig] = useState(false);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [pending, setPending] = useState('');
  const [scope, setScope] = useState<ExplanationKind | 'all'>('all');
  const [focus, setFocus] = useState('');
  const [edit, setEdit] = useState<{ kind: ExplanationKind; value: string }>();
  const [previous, setPrevious] = useState<GuideDraft>();
  const [review, setReview] = useState<GuideCorrections>();
  const request = useRef<AbortController>();
  const parts = guideParts(draft.text);
  const present = guideKinds.filter(k => !!parts[k]);
  const missing = guideKinds.filter(k => !parts[k]);
  const choice = access && modelChoice(access, settings);
  const busy = saving || !!pending;
  const ready = choice?.provider && choice.model && !choice.needsKey;
  const index = useMemo(() => guideSourceIndex(context.version.source), [context.version.source]);
  const references = { source: index.lines, work: context.work, tasks: context.tasks };
  const selection = useMemo(() => guideFocus(index, focus), [index, focus]);
  useEffect(() => {
    if (!session.models) return;
    const controller = new AbortController();
    setError('');
    void session
      .models(controller.signal)
      .then(info => {
        if (controller.signal.aborted) return;
        setAccess(info);
        setConfig(!info.providers.length || modelChoice(info, settings).needsKey);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(tr('暂时无法读取模型设置。', 'Could not load the model settings.'));
      });
    return () => {
      controller.abort();
      request.current?.abort();
    };
  }, [session, retry]);

  async function generate(requested: ExplanationKind[], action: 'draft' | 'fill' | 'rewrite' | 'review') {
    if (!session.ask || !choice || !ready || request.current || saving || !requested.length) return;
    const controller = new AbortController();
    request.current = controller;
    generating(true);
    setError('');
    const checking = action === 'review';
    const progress = checking
      ? tr('正在核对数学细节', 'Checking the mathematics')
      : action === 'rewrite'
        ? tr('正在重写', 'Rewriting ') + title(requested[0]!)
        : action === 'fill'
          ? tr('正在补全讲解', 'Filling missing sections')
          : tr('正在生成讲解', 'Drafting guide');
    setPending(progress + '…');
    setEdit(undefined);
    setConfig(false);
    try {
      const evidence = guideEvidence(context, requested, draft.text, focus, index);
      if (evidence.incomplete.length) {
        setError(
          tr(
            '原文超出可引用范围，请缩小行号范围。',
            'The passage exceeds the available context. Select a shorter range.',
          ) +
            ' ' +
            evidence.incomplete.map(m => m.label).join(', '),
        );
        return;
      }
      const result = await session.ask(
        {
          kind: checking ? 'audit' : 'question',
          source: evidence.source,
          question: guideQuestion(en, requested, focus, checking, evidence.selection),
          language: en ? 'en' : 'zh',
          providerId: choice.providerId,
          model: choice.model,
          apiKey: settings.key.trim(),
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      const response = guideAnswer(result, requested, evidence, checking);
      if (response.missing.length) {
        const sections = response.missing.map(title).join(en ? ', ' : '、');
        const issue = response.invalid.length
          ? tr('无效引用 ', 'Invalid reference ') + response.invalid[0]!.slice(0, 40)
          : '';
        const message = checking ? tr('复核未完成', 'Review incomplete') : tr('待重新生成', 'Retry generation');
        setError([message, sections, issue].filter(Boolean).join(' · '));
      }
      if (checking) {
        setReview(
          response.missing.length && !Object.keys(response.corrections).length ? undefined : response.corrections,
        );
      } else if (Object.keys(response.accepted).length) {
        const only = action === 'draft' && scope !== 'all' ? scope : action === 'rewrite' ? draft.only : undefined;
        setPrevious(draft.text ? draft : undefined);
        setReview(undefined);
        change({ text: guideBody({ ...parts, ...response.accepted }, en), only });
      }
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(
          cause instanceof Error && !(cause instanceof TypeError)
            ? cause.message
            : tr('请求失败，请重试。', 'Request failed. Please retry.'),
        );
    } finally {
      if (request.current === controller) {
        request.current = undefined;
        generating(false);
        setPending('');
      }
    }
  }

  function resolve(kind: ExplanationKind, accept: boolean) {
    const suggestion = review?.[kind];
    if (!suggestion) return;
    if (accept) {
      setPrevious(draft);
      change({ text: guideBody({ ...parts, [kind]: suggestion.text }, en), only: draft.only });
    }
    const remaining = { ...review };
    delete remaining[kind];
    setReview(Object.keys(remaining).length ? remaining : undefined);
  }
  return (
    <div
      class="guide-draft"
      onKeyDown={event => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault();
      }}
    >
      {access ? (
        <>
          <div class="work-bar">
            <button type="button" disabled={busy} aria-expanded={config} onClick={() => setConfig(!config)}>
              {choice?.provider && choice.provider.name + ' · ' + choice.model + ' · '}
              {tr('模型设置', 'Model settings')}
            </button>
            {previous && !busy && (
              <button
                type="button"
                onClick={() => {
                  change(previous);
                  setPrevious(undefined);
                  setReview(undefined);
                  setEdit(undefined);
                  setError('');
                }}
              >
                {tr('撤销上次修改', 'Undo last change')}
              </button>
            )}
          </div>
          {config && (
            <ReadingModel
              textOnly
              access={access}
              settings={settings}
              onSettings={setSettings}
              done={() => setConfig(false)}
            />
          )}
          <div class="guide-request">
            {!draft.text && (
              <label>
                {tr('讲解范围', 'Coverage')}
                <select disabled={busy} value={scope} onChange={e => setScope(e.currentTarget.value as typeof scope)}>
                  <option value="all">{tr('完整讲解 · 六段', 'All six sections')}</option>
                  {guideKinds.map(k => (
                    <option key={k} value={k}>
                      {title(k)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {tr('希望重点讲清什么？（可选）', 'Focus on a question (optional)')}
              <input
                type="text"
                disabled={busy}
                maxLength={400}
                placeholder={tr(
                  '可输入定义名或行号，如 L12–15 用了哪些假设？',
                  'Which assumptions are used in L12–15?',
                )}
                value={focus}
                onInput={e => setFocus(e.currentTarget.value)}
              />
            </label>
          </div>
          {focus.trim() && (
            <div class="guide-focus" role="status">
              {selection.matches.length > 0 && (
                <small>
                  {tr('已定位', 'Located')} · {selection.matches.map(m => m.label).join(en ? ', ' : '、')}
                </small>
              )}
              {selection.unavailable.length > 0 && (
                <small>
                  {tr('请核对当前版本的行号或名称', 'Check the lines or names in this version')} ·{' '}
                  {selection.unavailable.join(en ? ', ' : '、')}
                </small>
              )}
              {selection.ambiguous.length > 0 && (
                <small>
                  {tr(
                    '有同名声明，请补全命名空间或填写行号',
                    'Several declarations match. Use a qualified name or line number',
                  )}{' '}
                  · {selection.ambiguous.join(en ? ', ' : '、')}
                </small>
              )}
            </div>
          )}
          {pending ? (
            <div class="work-bar">
              <span role="status">{pending}</span>
              <button type="button" onClick={() => request.current?.abort()}>
                {tr('停止', 'Stop')}
              </button>
            </div>
          ) : !draft.text ? (
            <div class="guide-tools">
              <button
                class="lemma-claim"
                type="button"
                disabled={saving || !ready}
                onClick={() => void generate(scope === 'all' ? guideKinds : [scope], 'draft')}
              >
                {scope === 'all'
                  ? tr('生成六段讲解', 'Draft all six sections')
                  : tr('只生成这段', 'Draft this section')}
              </button>
              <small>{tr('先在本页预览，再决定是否发布。', 'Preview here before publishing.')}</small>
            </div>
          ) : (
            <div class="guide-tools">
              {missing.length > 0 && (
                <button
                  class="lemma-claim"
                  type="button"
                  disabled={saving || !ready}
                  onClick={() => void generate(missing, 'fill')}
                >
                  {en ? 'Draft remaining sections (' + missing.length + ')' : '补齐其余 ' + missing.length + ' 段'}
                </button>
              )}
              <button
                type="button"
                disabled={saving || !ready || !present.length}
                onClick={() => void generate(present, 'review')}
              >
                {tr('复核数学与表述', 'Review math and clarity')}
              </button>
              <small>
                {tr('额外调用一次模型，修改由你确认。', 'One additional request. You choose which changes to accept.')}
              </small>
            </div>
          )}
        </>
      ) : error ? (
        <button type="button" onClick={() => setRetry(retry + 1)}>
          {tr('重试', 'Retry')}
        </button>
      ) : (
        <span role="status">{tr('正在读取模型设置…', 'Loading model settings…')}</span>
      )}
      {error && <p role="alert">{error}</p>}
      {review && !busy && (
        <p role="status">
          {Object.keys(review).length
            ? tr('请逐段查看修改建议。', 'Review the suggested changes below.')
            : tr('本次模型复核未提出修改。', 'The model suggested no changes.')}
        </p>
      )}
      {guideKinds
        .filter(k => parts[k] || edit?.kind === k)
        .map(kind => {
          const suggestion = review?.[kind];
          return (
            <div key={kind} class="guide-section" role="group" aria-label={title(kind)}>
              <div class="work-bar">
                <strong>{title(kind)}</strong>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setEdit(edit?.kind === kind ? undefined : { kind, value: parts[kind] ?? '' })}
                >
                  {edit?.kind === kind ? tr('完成编辑', 'Done') : tr('编辑', 'Edit')}
                </button>
                <button type="button" disabled={busy || !ready} onClick={() => void generate([kind], 'rewrite')}>
                  {tr('重写这段', 'Rewrite section')}
                </button>
              </div>
              {edit?.kind === kind ? (
                <textarea
                  aria-label={title(kind)}
                  rows={5}
                  disabled={busy}
                  value={edit.value}
                  onInput={event => {
                    const value = event.currentTarget.value;
                    setEdit({ kind, value });
                    setPrevious(undefined);
                    setReview(undefined);
                    setError('');
                    change({ text: guideBody({ ...parts, [kind]: value }, en), only: draft.only });
                  }}
                />
              ) : (
                <GuideParagraph kind={kind} preview text={parts[kind] ?? ''} {...references} />
              )}
              {suggestion && (
                <div class="guide-correction">
                  <strong>{tr('复核意见', 'Review note')}</strong>
                  <RichProse text={suggestion.reason} />
                  <strong>{tr('建议改为', 'Suggested wording')}</strong>
                  <GuideParagraph kind={kind} preview text={suggestion.text} {...references} />
                  <div class="guide-tools">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setEdit(undefined);
                        resolve(kind, true);
                      }}
                    >
                      {tr('采用修改', 'Accept change')}
                    </button>
                    <button type="button" disabled={busy} onClick={() => resolve(kind, false)}>
                      {tr('保留原文', 'Keep original')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
    </div>
  );
}
