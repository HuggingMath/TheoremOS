import { cantorExample, cauchyExample } from '../problemExamples';
import type { WebTemplate } from '../shared';
import { webTaskEnvironment } from '../environment';

export type ResearchEntry = {
  kind: 'statement' | 'lean';
  template: typeof cantorExample.id | typeof cauchyExample.id;
  environment: 'standard' | 'mathlib';
  language: 'zh' | 'en';
};
export type ResearchEntryDraft = ResearchEntry & { source: string; task: string; statement: string };

/** Public links name a bundled example; a URL never supplies private problem text or executable source. */
export function readResearchEntry(search: string | URLSearchParams): ResearchEntry | undefined {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const kind = params.get('entry'),
    language = params.get('lang') ?? 'zh';
  if ((kind !== 'statement' && kind !== 'lean') || (language !== 'zh' && language !== 'en')) return;
  const template = kind === 'statement' ? cantorExample.id : cauchyExample.id;
  const environment = webTaskEnvironment;
  if (params.has('template') && params.get('template') !== template) return;
  // Earlier statement links used standard before the Web environment was unified.
  if (
    params.has('environment') &&
    params.get('environment') !== environment &&
    !(kind === 'statement' && params.get('environment') === 'standard')
  )
    return;
  return { kind, template, environment, language };
}

export function researchEntryQuery(entry: ResearchEntry): string {
  return `?${new URLSearchParams({ entry: entry.kind, template: entry.template, environment: entry.environment, lang: entry.language })}`;
}

/** Resolve against this deployment's templates. Preparing a draft neither submits it nor changes model settings. */
export function resolveResearchEntry(
  entry: ResearchEntry,
  templates: readonly WebTemplate[],
): ResearchEntryDraft | undefined {
  const fixed = readResearchEntry(researchEntryQuery(entry));
  if (!fixed) return;
  const template = templates.find(item => item.id === fixed.template && item.environment === fixed.environment);
  if (!template) return;
  const example = fixed.kind === 'statement' ? cantorExample : cauchyExample;
  const statement = fixed.language === 'en' ? example.originalEn : example.original;
  return { ...fixed, source: template.source, task: template.task, statement };
}

export function consumeResearchEntry(
  search: string | URLSearchParams,
  templates: readonly WebTemplate[],
  handlers: {
    statement(draft: ResearchEntryDraft): void;
    lean(draft: ResearchEntryDraft): void;
  },
): boolean {
  const entry = readResearchEntry(search),
    draft = entry && resolveResearchEntry(entry, templates);
  if (!draft) return false;
  handlers[draft.kind](draft);
  return true;
}
