import { loginHref, type WebExplainAnswer } from '../shared';
import type { WebFormalizationCapabilities } from '../formalizationTypes';
import type { ModelAccess } from './ReadingModel';
import type { ResearchFeedback, ResearchFeedbackInput } from '../researchProjectTypes';
import {
  api,
  base,
  bindResearchSession,
  readResearchSession,
  readResearchWebSession,
  type Item,
} from './researchShared';

// Load the account only when a reader asks to contribute. The public feed stays anonymous.
export async function openDiscussion(returnTo: string, changed: () => void) {
  const signal = AbortSignal.timeout(15000);
  const web = await readResearchWebSession(signal);
  if (web.auth === 'email' && (!web.account || web.termsRequired)) return { login: loginHref(returnTo) };
  const session = await readResearchSession(web, signal);
  if (!session.authenticated || !session.researcherId) return { login: loginHref(returnTo) };
  return {
    id: session.researcherId,
    name: session.profile?.displayName,
    async models(signal: AbortSignal): Promise<ModelAccess> {
      bindResearchSession(web, changed);
      const { generation } = await api<{ generation: WebFormalizationCapabilities }>('/api/formalizations', { signal });
      const providers = generation.providers?.length
        ? generation.providers
        : web.providers.map(provider => ({
            ...provider,
            defaultModel: web.defaults.model,
            key: web.account?.savedKeys?.some(item => item.providerId === provider.id)
              ? ('saved' as const)
              : web.localGateway === provider.id || web.account?.serverKeys?.includes(provider.id)
                ? ('server' as const)
                : ('required' as const),
          }));
      const active = providers.find(p => p.key === 'saved') ?? providers.find(p => p.key === 'server') ?? providers[0];
      return {
        providers,
        providerId: active?.id ?? '',
        model: active?.defaultModel ?? generation.model,
        hasKey: false,
      };
    },
    ask(
      request: {
        kind: 'question' | 'audit';
        source: string;
        question: string;
        language: 'zh' | 'en';
        providerId: string;
        model: string;
        apiKey: string;
      },
      signal: AbortSignal,
    ) {
      bindResearchSession(web, changed, 'resume');
      return api<WebExplainAnswer>('/api/reading/ask', {
        method: 'POST',
        signal,
        body: JSON.stringify({ ...request, history: [] }),
      });
    },
    post: (project: string, body: Extract<ResearchFeedbackInput, { kind: 'discussion' }>) => {
      bindResearchSession(web, changed, 'resume');
      return api<Item<ResearchFeedback>>(base + '/theorems/' + encodeURIComponent(project) + '/feedback', {
        method: 'POST',
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      });
    },
  };
}
