import { useRef, useState } from 'preact/hooks';
import {
  assembledText,
  pendingCitations,
  routeAuthors,
  routeSteps,
  wroteLemma,
  type TeamLemma,
  type StudyGroup,
  type ProofBlock,
} from '../communityTypes';
import { RichProse } from './richText';
import { Icon } from './ui/Icon';
import { stagePassages, type Passage } from './derivationPlan';
import { ProofClarifications } from './ProofClarifications';

type Props = {
  source?: Passage;
  lemma: TeamLemma;
  group: StudyGroup;
  generation: number;
  language: 'zh' | 'en';
  busy: boolean;
  save: (change: Record<string, unknown>, generation: number) => Promise<boolean>;
  close: () => void;
};
const plain = (blocks: ProofBlock[]) =>
  blocks.map(({ route, step, body, clarifications }) => ({
    route,
    step,
    body: body.trim(),
    clarifications: clarifications ?? [],
  }));
const reference = (block: ProofBlock) => 'R' + block.route + ' §' + block.step;

export function ProofAssembly({
  source: selectedPassage,
  lemma,
  group,
  generation,
  language,
  busy,
  save,
  close,
}: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [version] = useState(lemma.versions.length);
  const [base, setBase] = useState(generation);
  const [initial] = useState(lemma.assembly?.base === version ? lemma.assembly.blocks : []);
  const [blocks, setBlocks] = useState<ProofBlock[]>(() =>
    selectedPassage ? (stagePassages(lemma, [selectedPassage]) ?? initial) : initial,
  );
  const [active, setActive] = useState(-1);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const [routeId, setRouteId] = useState(selectedPassage?.route ?? 0);
  const [step, setStep] = useState(selectedPassage?.step ?? 1);
  const [confirmClose, setConfirmClose] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const me = group.members.find(member => member.mine)!;
  const lead = group.members.find(member => member.id === lemma.assignee?.id);
  const routes = (lemma.routes ?? []).filter(route => route.base === version);
  const route = routes.find(item => item.number === routeId) ?? routes[0]!;
  const steps = routeSteps(route.body);
  const used = new Set(blocks.map(block => block.route));
  const unresolved = routes.filter(item => used.has(item.number) && item.challenges.some(issue => !issue.resolvedAt));
  const previous = lemma.versions.at(-1);
  const stale = base !== generation;
  const dirty = JSON.stringify(plain(blocks)) !== JSON.stringify(plain(initial));
  const pending = blocks.flatMap(pendingCitations).length;
  const text = assembledText(blocks);
  const blocked = unresolved.length > 0 || pending > 0 || previous?.body === text;
  const valid = blocks.length > 0 && blocks.every(block => block.body.trim()) && text.length <= 8000;
  const included = blocks.some(block => block.route === route.number && block.step === step);
  const full = blocks.length >= 32 || (!used.has(route.number) && used.size >= 8);
  const credits = new Map<string, string>();
  if (lead) credits.set(lead.id, lead.name);
  const original = (block: ProofBlock) => routeSteps(lemma.routes![block.route - 1]!.body)[block.step - 1]!;
  for (const block of blocks) {
    for (const author of routeAuthors(lemma, block.route)) credits.set(author.id, author.name);
    if (block.body.trim() !== original(block)) {
      const prior = initial.find(item => reference(item) === reference(block));
      for (const editor of prior?.editors ?? []) credits.set(editor.id, editor.name);
      if (prior?.body !== block.body.trim()) credits.set(me.id, me.name);
    }
  }
  const hasReader = group.members.some(member => !credits.has(member.id) && !wroteLemma(lemma, member.id));
  const focus = (index: number) =>
    requestAnimationFrame(() =>
      panel.current
        ?.querySelector<HTMLElement>('[data-block="' + index + '"] textarea, [data-block="' + index + '"]')
        ?.focus(),
    );
  const update = (next: ProofBlock[]) => {
    setError('');
    setConfirmClose(false);
    setBlocks(next);
  };
  const move = (index: number, delta: number) => {
    const next = blocks.slice();
    const target = index + delta;
    next.splice(target, 0, ...next.splice(index, 1));
    update(next);
    setActive(-1);
    focus(target);
  };
  const write = async (submit: boolean) => {
    if (stale || busy || !valid || (submit ? !lead?.mine || dirty || !preview || blocked : !dirty)) return;
    const change = submit ? { kind: 'submitAssembly' } : { kind: 'saveAssembly', blocks: plain(blocks) };
    if (!(await save(change, base)))
      setError(
        tx(
          '保存失败，本地修改已保留。请核对最新合稿。',
          'Save failed. Your changes are still here. Check the latest draft.',
        ),
      );
  };
  const reload = () => {
    if (dirty && !confirmClose) {
      setConfirmClose(true);
      return;
    }
    close();
  };
  return (
    <section class="proof-assembly" ref={panel} aria-label={tx('多人合稿', 'Shared draft')}>
      <div class="assembly-heading">
        <strong>
          {tx('证明合稿', 'Proof draft')} · L{lemma.number}
        </strong>
        <button
          type="button"
          class="community-link"
          disabled={busy}
          onClick={() => {
            setPreview(!preview);
            setActive(-1);
          }}
        >
          {preview ? tx('返回编辑', 'Edit') : tx('整篇预览', 'Preview proof')}
        </button>
        <button type="button" class="community-link" disabled={busy} onClick={reload}>
          {confirmClose ? tx('放弃修改并关闭', 'Discard and close') : tx('关闭', 'Close')}
        </button>
      </div>
      <div class="assembly-trail">
        {blocks.map((block, index) => (
          <button
            type="button"
            key={reference(block)}
            onClick={() => {
              setPreview(false);
              focus(index);
            }}
          >
            {reference(block)}
          </button>
        ))}
        <span>→ v{version + 1}</span>
      </div>
      {!preview && (
        <div class="assembly-picker">
          <div class="assembly-sources">
            <select
              aria-label={tx('来源路线', 'Source route')}
              disabled={busy}
              value={route.number}
              onChange={event => {
                setRouteId(Number(event.currentTarget.value));
                setStep(1);
              }}
            >
              {routes.map(item => (
                <option value={item.number} key={item.number}>
                  R{item.number} · {item.title} · {item.author.name}
                </option>
              ))}
            </select>
            <select
              aria-label={tx('来源段落', 'Source paragraph')}
              disabled={busy}
              value={step}
              onChange={event => setStep(Number(event.currentTarget.value))}
            >
              {steps.map((part, index) => (
                <option key={index} title={part.slice(0, 110)} value={index + 1}>
                  § {index + 1} / {steps.length}
                </option>
              ))}
            </select>
          </div>
          <RichProse text={steps[step - 1] ?? ''} />
          <button
            type="button"
            class="community-link"
            disabled={busy || included || full || !steps[step - 1]}
            onClick={() => {
              update([...blocks, { route: route.number, step, body: steps[step - 1]! }]);
              setActive(-1);
              focus(blocks.length);
            }}
          >
            <Icon name="plus" />
            {included
              ? tx('已在合稿中', 'Already included')
              : full
                ? tx('最多 32 段、8 条路线', 'Limit: 32 passages, 8 routes')
                : tx('加入合稿', 'Append passage')}
          </button>
        </div>
      )}
      {!blocks.length ? (
        <p class="team-muted">
          {tx('选择原文段落加入合稿，再调整顺序、补写衔接。', 'Choose passages, reorder them and edit transitions.')}
        </p>
      ) : preview ? (
        <div class="assembly-paper">
          <RichProse text={text} />
        </div>
      ) : (
        blocks.map((block, index) => {
          const source = lemma.routes![block.route - 1]!;
          const changed = original(block) !== block.body.trim();
          return (
            <article
              class="assembly-block"
              data-block={index}
              data-source-selected={
                (selectedPassage?.route === block.route && selectedPassage.step === block.step) || undefined
              }
              key={reference(block)}
              tabIndex={-1}
            >
              <div class="assembly-line">
                <span>{String(index + 1).padStart(2, '0')}</span>
                <b>{reference(block)}</b>
                <bdi>{source.author.name}</bdi>
                {changed && <span>{tx('已修订', 'Edited')}</span>}
              </div>
              {active === index ? (
                <textarea
                  rows={5}
                  value={block.body}
                  maxLength={8000}
                  disabled={busy}
                  aria-label={tx('修订段落', 'Revise passage')}
                  onInput={event =>
                    update(
                      blocks.map((item, position) =>
                        position === index ? { ...block, body: event.currentTarget.value } : item,
                      ),
                    )
                  }
                />
              ) : (
                <RichProse text={block.body} />
              )}
              {changed && (
                <details>
                  <summary>{tx('对照原文', 'Original passage')}</summary>
                  <RichProse text={original(block)} />
                </details>
              )}
              <ProofClarifications
                {...{ lemma, language, block, busy }}
                selected={
                  selectedPassage?.route === block.route && selectedPassage.step === block.step
                    ? selectedPassage.clarification
                    : undefined
                }
                remove={number =>
                  update(
                    blocks.map(item =>
                      item === block
                        ? { ...item, clarifications: item.clarifications?.filter(ref => ref !== number) }
                        : item,
                    ),
                  )
                }
              />
              <div class="assembly-actions">
                <button
                  class="community-link"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setActive(active === index ? -1 : index);
                    requestAnimationFrame(() => panel.current?.querySelector('textarea')?.focus());
                  }}
                >
                  {active === index
                    ? tx('完成修订', 'Done')
                    : block.clarifications?.length
                      ? tx('据此修订', 'Revise with notes')
                      : tx('修订', 'Edit')}
                </button>
                <button
                  class="community-link"
                  type="button"
                  disabled={busy || index === 0}
                  onClick={() => move(index, -1)}
                >
                  {tx('上移', 'Move up')}
                </button>
                <button
                  class="community-link"
                  type="button"
                  disabled={busy || index === blocks.length - 1}
                  onClick={() => move(index, 1)}
                >
                  {tx('下移', 'Move down')}
                </button>
                <button
                  class="community-link"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    update(blocks.filter((_, position) => position !== index));
                    setActive(-1);
                  }}
                >
                  {tx('移除', 'Remove')}
                </button>
              </div>
            </article>
          );
        })
      )}
      <div class="assembly-footer">
        {!!blocks.length && (
          <div>
            {tx('证明署名：', 'Proof credit: ')}
            <bdi>{[...credits.values()].join(' · ')}</bdi>
          </div>
        )}
        {!hasReader && !!blocks.length && (
          <div>{tx('需另邀未参与本引理证明的成员独立复核。', 'Invite an independent reader for this lemma.')}</div>
        )}
        {!!unresolved.length && (
          <div>
            {unresolved.map(item => 'R' + item.number).join(' · ')}
            {tx(' 仍有质疑，可以保存，释疑后再提交。', ' has open questions. Save now and submit once resolved.')}
          </div>
        )}
        {pending > 0 && (
          <div class="citation-warning" role="status">
            {tx(pending + ' 条引用待核对。', pending + ' citations need review. ')}
            {dirty
              ? tx('保存后，请另一位组员核对改动。', 'Save and ask another member to check the changes.')
              : tx('请在「证明演化」的合稿中核对后再提交。', 'Check the draft in Evolution before submitting.')}
          </div>
        )}
        {stale && (
          <div role="alert">
            {tx('组内有更新，已保留本地修改。', 'The group has updates. Your edits are still here.')}
            {version === lemma.versions.length &&
            JSON.stringify(initial) ===
              JSON.stringify(lemma.assembly?.base === version ? lemma.assembly.blocks : []) ? (
              <button type="button" class="community-link" onClick={() => setBase(generation)}>
                {tx('已核对更新', 'Updates checked')}
              </button>
            ) : (
              <>
                <p>
                  {tx(
                    '请先复制本地修改，再关闭并打开最新合稿。',
                    'Copy your changes before reopening the latest draft.',
                  )}
                </p>
                <textarea readOnly value={text} aria-label={tx('本地合稿', 'Local draft')} />
              </>
            )}
          </div>
        )}
        {error && <div role="alert">{error}</div>}
        {text === previous?.body && (
          <div>{tx('与现有证明相同，请修订后再提交。', 'Revise the current proof before submitting.')}</div>
        )}
        <div class="der-tools">
          <span>
            {blocks.length}
            {tx(' 段', ' passages')} · {text.length} / 8000
          </span>
          {!dirty && lead?.mine && blocks.length > 0 ? (
            <button
              type="button"
              class="button primary"
              disabled={busy || stale || !valid || blocked}
              onClick={() => (preview ? void write(true) : setPreview(true))}
            >
              {preview ? tx('提交独立复核', 'Submit for review') : tx('预览并核对', 'Check proof')}
            </button>
          ) : (
            <button
              type="button"
              class="button primary"
              disabled={busy || stale || !valid || !dirty}
              onClick={() => void write(false)}
            >
              {tx('保存组内合稿', 'Save shared draft')}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
