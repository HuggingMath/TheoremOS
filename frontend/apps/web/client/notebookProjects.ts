import { freshWork, type Notebook, type WorkSummary } from './derivationNotebook';

export const routeName = (note: WorkSummary) => note.proofRoute?.name.trim() || note.title;

// A new argument inherits its problem and provenance. Its manuscript and evidence start independently.
export function newProofRoute(parent: Notebook, name: string): Notebook {
  const { scope, title, problem, projectName, sources, origin, depth } = parent;
  return {
    ...freshWork({ scope, title, problem }),
    projectName,
    proofRoute: { name: name.trim(), status: 'working', idea: '' },
    sources: sources.slice(),
    origin,
    depth,
  };
}

// notebookIndex orders the owner's notes by most recent save. Preserve that order within and across projects.
export function projectGroups(notes: WorkSummary[], query = '') {
  const groups = new Map<string, WorkSummary[]>();
  const search = query.trim().toLowerCase();
  for (const note of notes) {
    const project = note.projectName || '';
    if (search) {
      const fields = [
        project,
        note.title,
        note.proofRoute?.name,
        note.proofRoute?.idea,
        note.tried,
        note.gap,
        note.next,
        note.lastStep,
        note.annotation?.body,
        note.experiment?.trial.conclusion,
      ];
      if (!fields.some(field => field?.toLowerCase().includes(search))) continue;
    }
    const group = groups.get(project);
    if (group) group.push(note);
    else groups.set(project, [note]);
  }
  return groups;
}
