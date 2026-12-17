import { useState } from 'preact/hooks';
import { bulletinCitation, bulletinMarkdown, type Bulletin } from './bulletinModel';
import type { OpenProblem } from './openProblems';
import { noteCitation, noteMarkdown, type ProofNote } from './proofNotesModel';
import { reportMarkdown, type ProofReportData, type PublishedEdition } from './proofReportModel';
import { reportLink } from './proofReviews';
import { Icon } from './ui/Icon';

type Props = { language: 'zh' | 'en'; problem: OpenProblem; publication?: PublishedEdition } & (
  | { note: ProofNote; report?: never; bulletin?: never }
  | { note?: never; report: ProofReportData; bulletin?: never }
  | { note?: never; report?: never; bulletin: Bulletin; version?: string }
);

export function ProofExportTools(props: Props) {
  const { note, report, bulletin, language, problem, publication } = props;
  const version = bulletin ? props.version : undefined;
  const tx = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const page = new URL(location.pathname, location.origin);
  page.searchParams.set('lang', language);
  const citation = bulletin
    ? bulletinCitation(bulletin, problem.title[language], language, page.href, version)
    : report
      ? new URL(
          publication?.href ??
            reportLink(
              `#research-open-${problem.id}`,
              report.sections.map(item => item.pick),
            ),
          page,
        ).href
      : noteCitation(note, problem.title[language], page.href);
  const action = report ? tx('复制汇编链接', 'Copy report link') : tx('复制引用', 'Copy citation');
  const done = report ? tx('已复制链接', 'Link copied') : tx('已复制引用', 'Citation copied');
  const markdown = () => {
    const now = new Date().toISOString();
    const text = bulletin
      ? bulletinMarkdown(bulletin, problem.title[language], language, page.href, version)
      : report
        ? reportMarkdown(report, problem, language, page.href, now, publication)
        : noteMarkdown(note, problem.title[language], language, page.href, now);
    return text;
  };
  const filename = `theoremos-${problem.id}-${bulletin ? 'bulletin-' + (version ?? bulletin.id) : (publication?.edition.id ?? (report ? 'report' : note.section.id))}.md`;
  return (
    <ExportActions
      action={action}
      done={done}
      citation={!bulletin || version ? citation : undefined}
      markdown={markdown}
      filename={filename}
      manual={report ? tx('手动复制链接', 'Copy link manually') : tx('手动复制引用', 'Copy citation manually')}
      downloadLabel={tx('下载 Markdown', 'Download Markdown')}
    />
  );
}

type ExportProps = {
  action: string;
  done: string;
  manual: string;
  citation?: string;
  downloadLabel: string;
  filename: string;
  markdown: () => string | undefined;
};

export function CopyCitation({
  action,
  done,
  manual,
  citation,
}: Pick<ExportProps, 'action' | 'done' | 'manual'> & { citation: string }) {
  const [copied, setCopied] = useState<'copied' | 'manual'>();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(citation);
      setCopied('copied');
    } catch {
      setCopied('manual');
    }
  };
  return (
    <>
      <button onClick={() => void copy()} aria-live="polite">
        <Icon name={copied === 'copied' ? 'check' : 'copy'} />
        {copied === 'copied' ? done : action}
      </button>
      {copied === 'manual' && (
        <label class="ms-share">
          {manual}
          <textarea readOnly rows={4} value={citation} onFocus={event => event.currentTarget.select()} />
        </label>
      )}
    </>
  );
}

export function ExportActions({ action, done, manual, citation, downloadLabel, filename, markdown }: ExportProps) {
  const download = () => {
    const text = markdown();
    if (!text) return;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div class="ms-tools">
      {citation && <CopyCitation {...{ action, done, manual, citation }} />}
      <button onClick={download}>{downloadLabel}</button>
    </div>
  );
}
