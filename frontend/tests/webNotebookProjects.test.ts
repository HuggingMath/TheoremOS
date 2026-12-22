import { describe, expect, it } from 'vitest';
import { freshWork, withRevision, workSummary } from '../apps/web/client/derivationNotebook';
import { newProofRoute, projectGroups, routeName } from '../apps/web/client/notebookProjects';

function notebook() {
  const note = freshWork({
    scope: 'read:bessel:1',
    title: 'Real roots',
    problem: 'x² = 4',
    initial: 'x² = 4\nx = 2',
    source: { book: 'bessel', section: 1, label: 'Reference', quote: 'Original statement' },
  });
  return withRevision(
    undefined,
    {
      ...note,
      projectName: '  Roots ',
      proofRoute: { name: ' Square roots ', status: 'failed', idea: 'Take square roots' },
      gap: 'Missing sign',
      tried: 'Lost negative roots',
      next: 'Factor',
      photo: 'private image',
      annotations: [
        { id: crypto.randomUUID(), kind: 'verify', time: 2, body: 'Check signs', quote: 'x = 2', start: 1 },
      ],
    },
    3,
  );
}

describe('private proof projects', () => {
  it('keeps the original argument and evidence when starting another route', () => {
    const original = notebook();
    const next = newProofRoute(original, 'Factor');
    expect(next.id).not.toBe(original.id);
    expect(next).toMatchObject({
      projectName: 'Roots',
      scope: original.scope,
      problem: original.problem,
      sources: original.sources,
      proofRoute: { name: 'Factor', status: 'working', idea: '' },
      time: 0,
      serial: 0,
      text: '',
      photo: '',
      gap: '',
      tried: '',
      next: '',
      versions: [],
      responses: [],
    });
    expect(next.annotations).toBeUndefined();
    expect(next.sync).toBeUndefined();
    next.sources.pop();
    expect(original.sources).toHaveLength(1);
    expect(original.text).toContain('x = 2');
  });
  it('keeps previous names, ideas and reasons, even when only changing a status or project', () => {
    const first = notebook();
    const changed = withRevision(first, { ...first, proofRoute: { ...first.proofRoute!, status: 'paused' } }, 4);
    expect(changed.versions[0]).toMatchObject({
      projectName: 'Roots',
      proofRoute: first.proofRoute,
      tried: first.tried,
    });
    const renamed = withRevision(changed, { ...changed, projectName: 'New name' }, 5);
    expect(renamed.versions[0]?.projectName).toBe('Roots');
    const removed = withRevision(renamed, { ...renamed, projectName: '    ' }, 6);
    expect(removed.projectName).toBeUndefined();
    expect(removed.proofRoute).toEqual(changed.proofRoute);
    expect(removed.versions[0]?.projectName).toBe('New name');
    expect(withRevision(removed, removed, 7).versions).toHaveLength(3);
  });
  it('indexes genuine progress and searches project, route and evidence alongside old notebooks', () => {
    const first = notebook();
    const older = workSummary(first);
    const recent = workSummary(newProofRoute(first, 'Factoring'));
    const legacy = { id: 'old', scope: 'solve:', title: 'Legacy', time: 1, gap: '', next: '', confirmed: false };
    const rows = [recent, older, legacy];
    expect(older).toMatchObject({
      lastStep: 'x = 2',
      annotation: { body: 'Check signs' },
      hasPhoto: true,
      sourceCount: 1,
    });
    expect(JSON.stringify(older)).not.toMatch(/private image|Original statement/);
    expect(projectGroups(rows).get('Roots')?.map(routeName)).toEqual(['Factoring', 'Square roots']);
    expect(projectGroups(rows).get('')).toEqual([legacy]);
    expect(projectGroups(rows, 'FACToring').get('Roots')).toEqual([recent]);
    expect(projectGroups(rows, 'negative').get('Roots')).toEqual([older]);
    expect(projectGroups(rows, 'check signs').get('Roots')).toEqual([older]);
    expect(projectGroups(rows, 'roots').get('Roots')).toHaveLength(2);
  });
});
