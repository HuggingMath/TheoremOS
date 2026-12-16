import { useState } from 'preact/hooks';
import type { ResearchEntry, ResearchNote, StudyGroup } from '../communityTypes';
import { playerLink } from './CommunityRatings';
import { Rich } from './richText';
import { Icon } from './ui/Icon';
import { parentProblem, relationKinds, type OpenProblem } from './openProblems';
import { paperLink, paperStatus, resultKinds, type Milestone } from './researchTimeline';

type Props = {
  group: StudyGroup;
  source?: OpenProblem;
  citation?: Milestone;
  language: 'zh' | 'en';
  busy: boolean;
  write: (body: Record<string, unknown>) => Promise<boolean>;
};

export function ResearchQuestions({ group, language, busy, write, source, citation }: Props) {
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const { question, questions = [] } = group;
  const [editing, setEditing] = useState(!question && (!!source || !questions.length));
  const [filter, setFilter] = useState('');
  const [newest, setNewest] = useState(false);
  const notes = question?.notes.filter(note => !filter || note.kind === filter) ?? [];
  if (newest) notes.reverse();
  const [body, setBody] = useState(() => {
    if (!source) return '';
    const sections = [source.statement[language], source.gap[language]];
    if (citation) {
      sections.push(
        `${tx('文献进展', 'Research timeline')}: ${citation.authors} · arXiv:${citation.arxiv} · ${paperStatus[citation.status][language]} · ${resultKinds[citation.kind][language]}\n${citation.summary[language]}`,
      );
      sections.push(`${tx('问题出处', 'Problem source')}: ${source.source.url}`);
    }
    const parent = parentProblem(source);
    if (parent && source.parent) {
      sections.push(
        `${tx('主问题', 'Parent problem')}: ${parent.title[language]} · ${relationKinds[source.parent.kind][language]}\n${source.parent.explanation[language]}`,
      );
    }
    return sections.join('\n\n');
  });
  const [preview, setPreview] = useState(false);
  const kinds: Record<ResearchNote['kind'], string> = {
    approach: tx('证明思路', 'Proof approach'),
    lemma: tx('候选引理', 'Proposed lemma'),
    gap: tx('论证缺口', 'Proof gap'),
    counterexample: tx('候选反例', 'Possible counterexample'),
    reference: tx('相关文献', 'Literature'),
  };
  const date = (iso: string) => (
    <time dateTime={iso}>{new Date(iso).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })}</time>
  );
  const entry = (item: ResearchEntry, label: string) => (
    <article class="research-entry" key={item.id}>
      <div class="research-byline">
        <strong>{label}</strong>
        <a href={playerLink(item.author.id)}>
          <bdi>{item.author.name}</bdi>
        </a>
        {date(item.createdAt)}
      </div>
      <div class="research-prose">
        <Rich text={item.body} />
      </div>
      {item.reference && (
        <p class="research-reference">
          {tx('出处：', 'Source: ')}
          {/^https:\/\/arxiv\.org\/(?:abs|pdf)\/[a-z0-9./-]+(?:#page=\d+)?$/u.test(item.reference) ? (
            <a href={item.reference} target="_blank" rel="noopener noreferrer">
              {item.reference}
            </a>
          ) : (
            item.reference
          )}
        </p>
      )}
    </article>
  );
  return (
    <section class="research-questions">
      {question && (
        <>
          <h2>{question.title}</h2>
          {entry(question, tx('问题', 'Question'))}
        </>
      )}
      <div class="lesson-bar">
        <h3>
          {question ? tx('研究进展', 'Research notes') : tx('研究问题', 'Research questions')} ·{' '}
          {question ? question.notes.length : questions.length}
        </h3>
        <button class="button" aria-expanded={editing} disabled={busy} onClick={() => setEditing(!editing)}>
          <Icon name={editing ? 'x' : 'plus'} />
          {editing ? tx('收起', 'Close') : question ? tx('记录进展', 'Add note') : tx('提出问题', 'New question')}
        </button>
      </div>
      <form
        class="research-form"
        hidden={!editing}
        onSubmit={async event => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          const fields = question
            ? { action: 'note', questionId: question.id, kind: data.get('kind') }
            : { action: 'question', title: data.get('title') };
          if (await write({ ...fields, body, reference: data.get('reference') })) {
            form.reset();
            setBody('');
            setPreview(false);
            setFilter('');
            setEditing(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          {question ? (
            <label>
              {tx('记录类型', 'Note type')}
              <select name="kind">
                {Object.entries(kinds).map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              {tx('问题标题', 'Question title')}
              <input name="title" defaultValue={source?.title[language]} maxLength={160} required />
            </label>
          )}
          <label>
            {question ? tx('进展正文', 'Note') : tx('问题与假设', 'Statement and hypotheses')}
            <textarea
              required
              maxLength={8000}
              rows={6}
              value={body}
              onInput={event => setBody(event.currentTarget.value)}
              placeholder={tx('正文或 LaTeX 公式', 'Text or LaTeX')}
            />
          </label>
          {preview && (
            <div class="research-prose research-preview">
              <Rich text={body} />
            </div>
          )}
          <label>
            {tx('文献或出处（可选）', 'Reference (optional)')}
            <input
              name="reference"
              defaultValue={citation ? paperLink(citation) : source?.source.url}
              maxLength={1000}
            />
          </label>
          <div class="lesson-bar">
            <button type="button" class="community-link" aria-pressed={preview} onClick={() => setPreview(!preview)}>
              {preview ? tx('隐藏预览', 'Hide preview') : tx('预览公式', 'Preview math')}
            </button>
            <button class="button primary" disabled={!body.trim()}>
              <Icon name="check" />
              {question ? tx('保存记录', 'Save note') : tx('发到研究组', 'Post to group')}
            </button>
          </div>
        </fieldset>
      </form>
      {question && (
        <p class="lesson-meta">
          {tx('组内讨论 · 未经 Lean 独立校验', 'Group discussion · Not independently checked by Lean')}
        </p>
      )}
      {question && question.notes.length > 0 && (
        <>
          <div class="research-note-controls">
            <select
              aria-label={tx('筛选组内进展', 'Filter group notes')}
              value={filter}
              onChange={event => setFilter(event.currentTarget.value)}
            >
              <option value="">{tx('全部类型', 'All note types')}</option>
              {Object.entries(kinds).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label={tx('时间顺序', 'Note order')}
              value={newest ? 'newest' : 'oldest'}
              onChange={event => setNewest(event.currentTarget.value === 'newest')}
            >
              <option value="oldest">{tx('最早在前', 'Oldest first')}</option>
              <option value="newest">{tx('最新在前', 'Newest first')}</option>
            </select>
            <span class="lesson-meta" aria-live="polite">
              {notes.length} / {question.notes.length}
            </span>
          </div>
          {notes.length ? (
            <ol class="research-timeline">
              {notes.map(note => (
                <li key={note.id}>{entry(note, kinds[note.kind])}</li>
              ))}
            </ol>
          ) : (
            <p class="community-empty" role="status">
              {tx('暂无此类进展。', 'No notes of this type.')}
            </p>
          )}
        </>
      )}
      {questions.map(item => (
        <div key={item.id} class="research-entry">
          <a href={`#research-${group.id}-${item.id}`}>{item.title}</a>
          <div class="research-byline">
            <bdi>{item.author.name}</bdi>
            <span>{tx(`${item.count} 条进展`, `${item.count} notes`)}</span>
            {date(item.updatedAt)}
          </div>
        </div>
      ))}
    </section>
  );
}
