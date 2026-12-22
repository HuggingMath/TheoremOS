import { useState } from 'preact/hooks';
import { proofAuthors, type ResearchQuestion, type StudyGroup } from '../communityTypes';
import { Rich } from './richText';
import { PaperReview } from './TeamPaperReview';
import { Icon } from './ui/Icon';
import { paperSections, paperLatex } from './teamPaperExport';

type Props = {
  group: StudyGroup;
  question: ResearchQuestion;
  language: 'zh' | 'en';
  busy: boolean;
  write: (body: Record<string, unknown>) => Promise<boolean>;
};
type Draft = { section: number | 'sign'; generation: number; boardGeneration: number; body: string };

export function PaperOutline({ question, language }: Pick<Props, 'question' | 'language'>) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { chapters } = paperSections(question);
  const unresolved =
    question.paper?.threads?.filter(thread => thread.target !== 'lemma' && thread.replies.at(-1)?.kind !== 'resolve') ??
    [];
  const jump = (id: string) => {
    const section = document.getElementById(id);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: 'start' });
  };
  return (
    <nav class="paper-outline" aria-label={tx('目录与分工', 'Outline and roles')}>
      <strong>
        <Icon name="book-open" />
        {tx('目录与分工', 'Outline and roles')}
      </strong>
      {chapters.map(({ lemma, proof, review, outdated }) => (
        <button type="button" key={lemma.number} class="paper-jump" onClick={() => jump('paper-lemma-' + lemma.number)}>
          <span>L{lemma.number}</span>
          <span>
            {lemma.title}
            <small>
              <span>
                {tx('证明', 'Proof')}{' '}
                <bdi>
                  {proofAuthors(lemma, proof)
                    .map(person => person.name)
                    .join(' · ')}
                </bdi>
              </span>
              <span>
                {tx('复核', 'Review')} <bdi>{review.author.name}</bdi>
              </span>
              {outdated && <b>{tx('说明待核对', 'Check note')}</b>}
              {unresolved.some(thread => thread.section === lemma.number) && <b>{tx('评议中', 'In discussion')}</b>}
            </small>
          </span>
        </button>
      ))}
      <div>
        <button type="button" onClick={() => jump('paper-abstract')}>
          {tx('摘要', 'Abstract')}
        </button>
        <button type="button" onClick={() => jump('paper-conclusion')}>
          {tx('结论', 'Conclusions')}
        </button>
        <button type="button" onClick={() => jump('paper-authors')}>
          {tx('作者与贡献', 'Authors and contributions')}
        </button>
      </div>
    </nav>
  );
}

export function TeamPaper({ group, question, language, busy, write }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { chapters, notes, omitted } = paperSections(question);
  const { generation = 0, signatures = [], edits = [] } = question.paper ?? {};
  const boardGeneration = question.board?.generation ?? 0;
  const [draft, setDraft] = useState<Draft>();
  const [notice, setNotice] = useState('');
  const me = group.members.find(member => member.mine);
  const threads = question.paper?.threads?.filter(thread => thread.target !== 'lemma') ?? [];
  const review = {
    threads: question.paper?.threads ?? [],
    language,
    mine: me?.id,
    generation,
    boardGeneration,
    disabled: busy || !!draft,
    send: (change: Record<string, unknown>) =>
      write({ action: 'paper', questionId: question.id, generation, boardGeneration, change }),
  };
  const pending = threads.filter(thread => thread.replies.at(-1)?.kind !== 'resolve');
  const archived = threads.filter(
    thread =>
      (thread.section > 0 && !chapters.some(({ lemma }) => lemma.number === thread.section)) ||
      (thread.target === 'note' && !notes.get(thread.section)?.body),
  );
  const jumpToReview = () => {
    const target =
      document.querySelector<HTMLElement>(
        '.team-paper .paper-discussion:not([data-state="resolved"]) .thread-toggle',
      ) ?? document.querySelector<HTMLElement>('.team-paper .thread-archive summary');
    if (target?.getAttribute('aria-expanded') === 'false' || target?.matches('details:not([open]) > summary'))
      target.click();
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'center' });
  };
  const signed = signatures.some(signature => signature.author.id === me?.id);
  const needsCheck = chapters.some(item => item.outdated);
  const eligible = chapters.length > 0 && !needsCheck;
  const stale = !!draft && (draft.generation !== generation || draft.boardGeneration !== boardGeneration);
  const missing =
    draft &&
    typeof draft.section === 'number' &&
    draft.section > 0 &&
    !chapters.some(item => item.lemma.number === draft.section);
  const begin = (section: Draft['section']) => {
    setNotice('');
    setDraft({
      section,
      generation,
      boardGeneration,
      body: section === 'sign' ? '' : (notes.get(section)?.body ?? ''),
    });
  };
  const send = async (change: Record<string, unknown>) => {
    if (busy || stale) return;
    if (await write({ action: 'paper', questionId: question.id, generation, boardGeneration, change })) {
      setDraft(undefined);
      setNotice(
        change.kind === 'sign'
          ? tx('已记录你的署名。', 'Your signature was recorded.')
          : change.kind === 'unsign'
            ? tx('已撤回署名。', 'Signature withdrawn.')
            : tx('已保存本节。', 'Section saved.'),
      );
    }
  };
  const download = () => {
    if (!eligible || draft || busy) return;
    const url = URL.createObjectURL(
      new Blob([paperLatex(question, language)], { type: 'application/x-tex;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'theoremos-' + question.id + '.tex';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  const editor = (section: Draft['section'], outdated = false) => {
    if (!draft || draft.section !== section) return null;
    const signing = section === 'sign';
    const current = signing ? undefined : notes.get(section);
    const valid = signing ? eligible && !!draft.body.trim() : outdated || draft.body.trim() !== (current?.body ?? '');
    return (
      <form
        class="paper-compose"
        onSubmit={event => {
          event.preventDefault();
          if (valid && !stale && !missing)
            void send(
              signing ? { kind: 'sign', contribution: draft.body } : { kind: 'edit', section, body: draft.body },
            );
        }}
      >
        <label>
          {signing ? tx('我的贡献', 'My contribution') : tx('本节内容', 'Section text')}
          <textarea
            rows={signing ? 2 : 5}
            required={signing}
            maxLength={signing ? 320 : 6000}
            value={draft.body}
            disabled={busy}
            onInput={event => setDraft({ ...draft, body: event.currentTarget.value })}
            placeholder={
              signing
                ? tx('说明你负责的论证或复核。', 'Describe your proof or review.')
                : tx('可用 $…$ 和 $$…$$ 输入公式。', 'Use $…$ and $$…$$ for math.')
            }
          />
        </label>
        {!signing && draft.body.trim() && (
          <div class="paper-preview">
            <small>{tx('预览', 'Preview')}</small>
            <Rich text={draft.body} />
          </div>
        )}
        {signing ? (
          <p>
            {tx(
              '确认后，组员导出的本版论文会包含你的署名及贡献。可随时撤回。',
              'Your name and contribution will appear in exports of this edition. You can withdraw your signature.',
            )}
          </p>
        ) : (
          !!signatures.length && (
            <p>{tx('保存修改后，所有作者需重新署名。', 'All authors must sign again after a change.')}</p>
          )
        )}
        {stale && (
          <p role="alert">
            {missing
              ? tx('本节引理已转入重审，请先保留你的文字。', 'This lemma needs review. Keep a copy of your text.')
              : tx(
                  '论文或引理已更新。核对最新内容后再继续。',
                  'The paper or lemmas changed. Check the latest text before continuing.',
                )}
          </p>
        )}
        {stale && current && (
          <div class="paper-preview">
            <small>{tx('当前版本', 'Current version')}</small>
            <Rich text={current.body} />
          </div>
        )}
        <footer>
          <button type="button" class="community-link" disabled={busy} onClick={() => setDraft(undefined)}>
            {tx('取消', 'Cancel')}
          </button>
          {stale ? (
            <button
              type="button"
              class="button"
              disabled={!!missing || busy}
              onClick={() => setDraft({ ...draft, generation, boardGeneration })}
            >
              {tx('保留输入，基于新版继续', 'Keep my text and continue')}
            </button>
          ) : (
            <button class="button primary paper-save" disabled={busy || !valid}>
              {signing
                ? tx('确认署名', 'Confirm signature')
                : outdated
                  ? tx('核对并保存', 'Confirm and save')
                  : tx('保存章节', 'Save section')}
            </button>
          )}
        </footer>
      </form>
    );
  };
  const sectionView = (number: number, label: string, outdated = false) => {
    const note = notes.get(number);
    const history = edits.filter(edit => edit.section === number);
    return (
      <section
        class="paper-note"
        data-section={number}
        tabIndex={number > 0 ? undefined : -1}
        id={number > 0 ? undefined : number === 0 ? 'paper-abstract' : 'paper-conclusion'}
      >
        <div class="paper-row">
          <strong>{label}</strong>
          <button
            type="button"
            disabled={busy || !!draft}
            class="community-link paper-edit"
            onClick={() => begin(number)}
          >
            <Icon name="square-pen" />
            {outdated ? tx('核对说明', 'Review note') : note?.body ? tx('修订', 'Revise') : tx('撰写', 'Write')}
          </button>
        </div>
        {outdated && (
          <p class="paper-warning">
            {tx(
              '证明已有新版。核对这段说明后才能署名或导出。',
              'The proof changed. Review this note before signing or exporting.',
            )}
          </p>
        )}
        {editor(number, outdated)}
        {draft?.section !== number && note?.body && (
          <PaperReview
            {...review}
            disabled={review.disabled || outdated}
            target="note"
            section={number}
            version={history.length}
            writer={note.editor}
            text={note.body}
          />
        )}
        {!!history.length && (
          <details class="paper-versions">
            <summary>
              {tx('修订记录', 'History')} · {history.length} · <bdi>{note?.editor.name}</bdi>
            </summary>
            {history
              .slice()
              .reverse()
              .map((entry, index) => (
                <section key={history.length - index}>
                  <small>
                    v{history.length - index} · <bdi>{entry.editor.name}</bdi> ·{' '}
                    {new Date(entry.createdAt).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })}
                  </small>
                  <Rich text={entry.body || tx('已清空', 'Cleared')} />
                </section>
              ))}
          </details>
        )}
      </section>
    );
  };
  return (
    <article class="team-paper" aria-label={tx('联合论文', 'Group paper')}>
      <header>
        <div>
          <small>{tx('研究组工作稿', 'Working paper')}</small>
          <h2>{question.title}</h2>
        </div>
        <button class="button paper-export" type="button" disabled={!eligible || !!draft || busy} onClick={download}>
          <Icon name="download" />
          {tx('导出 LaTeX', 'Export LaTeX')}
        </button>
        <div class="paper-meter">
          <span>
            {tx('已收录引理', 'Included lemmas')} {chapters.length} / {chapters.length + omitted}
          </span>
          <span>
            {tx('已署名', 'Signed')} {signatures.length}
          </span>
        </div>
      </header>
      <div class="paper-sheet">
        <div class="paper-byline">
          {signatures.length
            ? signatures.map(entry => <bdi key={entry.author.id}>{entry.author.name}</bdi>)
            : tx('尚未署名', 'Unsigned draft')}
        </div>
        <div class="thread-guide">
          <Icon name="message-square-text" />
          <span>
            {tx(
              '选中其他组员的文字或点击公式，即可提问。',
              'Select a colleague’s text or click a formula to ask a question.',
            )}
          </span>
          {!!pending.length && (
            <button type="button" class="community-link" onClick={jumpToReview}>
              {tx('待处理', 'Open')} · {pending.length}
              <Icon name="arrow-down" />
            </button>
          )}
        </div>
        {sectionView(0, tx('摘要', 'Abstract'))}
        <section class="paper-body">
          <h4>{tx('研究问题', 'Research question')}</h4>
          <Rich text={question.body} />
        </section>
        <details class="paper-compact-index">
          <summary>{tx('目录与分工', 'Outline and roles')}</summary>
          <PaperOutline question={question} language={language} />
        </details>
        {!!omitted && (
          <p class="paper-muted">
            {tx(
              `另有 ${omitted} 条引理尚待复核，未收录。`,
              omitted === 1
                ? 'One lemma is awaiting review and is not included.'
                : `${omitted} lemmas await review and are omitted.`,
            )}
          </p>
        )}
        {!chapters.length && (
          <p class="paper-warning">
            {tx(
              '先在依赖图中完成一条引理的复核，即可编排、署名和导出。',
              'Review a lemma in the dependency graph to enable signing and export.',
            )}
          </p>
        )}
        {chapters.map(({ lemma, proof, review: proofReview, outdated }) => (
          <section tabIndex={-1} class="paper-chapter" id={'paper-lemma-' + lemma.number} key={lemma.number}>
            <h4>
              <span>L{lemma.number}</span>
              {lemma.title}
            </h4>
            <div class="paper-meta">
              {tx('证明', 'Proof')} v{lemma.versions.length} ·{' '}
              <bdi>
                {proofAuthors(lemma, proof)
                  .map(person => person.name)
                  .join(' · ')}
              </bdi>
              　{tx('复核', 'Review')} · <bdi>{proofReview.author.name}</bdi>
              {!!lemma.dependsOn.length &&
                ' · ' + tx('依赖 ', 'Uses ') + lemma.dependsOn.map(number => 'L' + number).join(', ')}
            </div>
            {sectionView(lemma.number, tx('章节说明', 'Section note'), outdated)}
            <div class="paper-statement">
              <Rich text={lemma.statement} />
            </div>
            <PaperReview
              {...review}
              target="proof"
              section={lemma.number}
              version={lemma.versions.length}
              writer={proof.author}
              text={proof.body}
            />
          </section>
        ))}
        {missing && draft && editor(draft.section)}
        {sectionView(-1, tx('结论与未决问题', 'Conclusions and open questions'))}
        {!!archived.length && (
          <details class="thread-archive">
            <summary>
              {tx('未收录段落的评议', 'Discussions on omitted passages')} · {archived.length}
            </summary>
            {archived.map(thread => (
              <section key={thread.number}>
                <strong>
                  {thread.section > 0
                    ? 'L' + thread.section
                    : thread.section === 0
                      ? tx('摘要', 'Abstract')
                      : tx('结论', 'Conclusion')}{' '}
                  · v{thread.version}
                </strong>
                <blockquote>
                  <Rich text={thread.quote} />
                </blockquote>
                {[thread, ...thread.replies].map((entry, index) => (
                  <p key={index}>
                    <bdi>{entry.author.name}</bdi> · <Rich text={entry.body} />
                  </p>
                ))}
              </section>
            ))}
          </details>
        )}
        <section class="paper-authors" tabIndex={-1} id="paper-authors">
          <div class="paper-row">
            <h4>{tx('作者与贡献', 'Authors and contributions')}</h4>
            {signed ? (
              <button
                class="community-link paper-unsign"
                disabled={!!draft || busy}
                onClick={() => void send({ kind: 'unsign' })}
              >
                {tx('撤回署名', 'Withdraw signature')}
              </button>
            ) : (
              <button
                class="button primary paper-sign"
                disabled={!eligible || busy || !!draft}
                onClick={() => begin('sign')}
              >
                {tx('填写贡献并署名', 'Add contribution and sign')}
              </button>
            )}
          </div>
          {editor('sign')}
          {signatures.map(entry => (
            <div key={entry.author.id}>
              <strong>
                <Icon name="circle-check" />
                <bdi>{entry.author.name}</bdi>
              </strong>
              <Rich text={entry.contribution} />
            </div>
          ))}
          <p class="paper-muted">
            {tx(
              '仅导出当前稿、已复核的引理和确认署名的作者贡献。组内复核不等同于形式化验证。',
              'Exports include the current text, reviewed lemmas and signed contributions only. Peer review is not formal verification.',
            )}
          </p>
          {notice && <p role="status">{notice}</p>}
        </section>
      </div>
    </article>
  );
}
