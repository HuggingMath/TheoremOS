import { proofAuthors, routeSteps, type TeamLemma } from '../communityTypes';

export function proofLineage(lemma: TeamLemma) {
  const versions = lemma.versions;
  const routes = lemma.routes ?? [];
  const live = routes.some(route => route.base === versions.length) || lemma.assembly?.base === versions.length;
  return Array.from({ length: versions.length + Number(live || !versions.length) }, (_, base) => {
    const proof = versions[base];
    const draft = !proof && lemma.assembly?.base === base ? lemma.assembly : undefined;
    const blocks = proof?.blocks ?? draft?.blocks ?? [];
    const branches = routes
      .filter(route => route.base === base)
      .map(route => {
        const original = routeSteps(route.body);
        const passages = blocks.flatMap((block, index) =>
          block.route === route.number ? [{ block, position: index + 1, original: original[block.step - 1] }] : [],
        );
        const included = proof ? !!proof.routes?.includes(route.number) : !!passages.length;
        const pending = route.challenges.filter(issue => !issue.resolvedAt).length;
        return { route, included, passages, pending };
      });
    return {
      key: proof ? 'v' + (base + 1) : 'draft',
      base,
      proof,
      draft,
      blocks,
      branches,
      authors: proof ? proofAuthors(lemma, proof) : [],
      review: proof?.reviews.at(-1),
    };
  });
}
