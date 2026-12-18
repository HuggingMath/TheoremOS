import { impactKey, type LemmaImpactNode } from '../communityTypes';
export { impactKey, impactNetwork } from '../communityTypes';
export const impactLink = (point: Pick<LemmaImpactNode, 'problemId' | 'stepId'>) =>
  '#research-impact@' + impactKey(point);
