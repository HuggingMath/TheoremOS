import { describe, expect, it } from 'vitest';
import { recordedSolutionRoute } from '../apps/web/client/solutionRoute';
import { buildTrajectory, emptyTrajectory, mergeTrajectory } from '../apps/web/client/trajectory';
import { AgentActivity } from '../apps/web/client/agentActivity';
import { researchProgress } from '../apps/web/client/researchTrail';
import { webAgentActionLimits, type WebAgentAction, type WebRun } from '../apps/web/shared';
import { WebStorage } from '../apps/web/storage';
import { researchEntry, WebTrajectories } from '../apps/web/trajectory';

function action(sequence: number, fields: Partial<WebAgentAction> = {}): WebAgentAction {
  return {
    kind: 'message',
    phase: 'completed',
    itemId: `item-${sequence}`,
    workerId: 'solver',
    status: 'done',
    text: `Exploration ${sequence}`,
    textSource: 'commentary',
    at: new Date(1_800_000_000_000 + sequence * 1000).toISOString(),
    sequence,
    ...fields,
  };
}

describe('native research without a task plan', () => {
  it('merges retained updates after the last full page and fetches the final summary on completion', async () => {
    const count = webAgentActionLimits.page;
    const run = {
      id: 'demo',
      researchMode: 'skill',
      events: [],
      status: 'running',
      actions: { count, dropped: 1 },
    } as WebRun;
    const reads: string[] = [];
    const activity = new AgentActivity(async <T>(url: string) => {
      reads.push(url);
      const { searchParams } = new URL(url, 'http://localhost');
      const dropped = run.actions!.dropped!;
      const actions = searchParams.get('after') === '0'
        ? Array.from({ length: count }, (_, index) => action(index + 1, index === 0 ? {} : { kind: 'reasoning' }))
        : [];
      const latest = researchEntry(action(count + dropped))!;
      return {
        actions,
        dropped,
        researchTail:
          searchParams.get('knownDropped') === String(dropped) ? undefined : { entries: [latest], partial: true },
      } as T;
    });
    const sync = () => new Promise<void>(resolve => {
      const unsubscribe = activity.subscribe(id => {
        if (!activity.state(id).loading) {
          unsubscribe();
          resolve();
        }
      });
      activity.sync(run);
    });
    await sync();
    expect(reads.at(-1)).toContain(`after=${count}&knownDropped=1`);
    expect(activity.research(run.id)?.entries.map(record => record.sequence)).toEqual([1, count + 1]);
    run.status = 'completed';
    run.actions!.dropped = 2;
    await sync();
    const result = researchProgress(run, activity.research(run.id));
    expect(result.partial).toBe(true);
    expect(result.report?.sequence).toBe(count + 2);
    expect(result.entries).toHaveLength(3);
    expect(activity.research('unrelated')).toBeUndefined();
    expect(activity.records(run).actions).toHaveLength(count);
  });

  it('shows actual native assignments and their records without creating proof dependencies', () => {
    const data = emptyTrajectory();
    const steps = buildTrajectory({ data, status: 'running', createdAt: action(0).at });
    const route = recordedSolutionRoute({
      id: 'run',
      data,
      steps,
      status: 'running',
      nativeTeam: {
        schema: 'theorem-os.web-native-team.v1',
        runId: 'solver',
        maxAgents: 4,
        memberCount: 2,
        taskCount: 3,
        taskOmissions: 1,
        deliveries: [],
        adoptions: [],
        tasks: [
          {
            id: 'one',
            memberId: 'helper',
            objective: 'Explore an example',
            revision: 1,
            profiles: [],
            status: 'delivered',
          },
          { id: 'two', memberId: 'other', objective: 'Check the lemma', revision: 1, profiles: [], status: 'running' },
        ],
        findings: [{ ref: 'research:1', taskId: 'one', from: 'helper', text: 'Local result', status: 'recorded' }],
      },
    });
    expect(route.nodes.find(node => node.id === 'native-record:research:1')).toMatchObject({
      parentId: 'native:one',
      summary: 'Local result',
    });
    expect(route.nodes.find(node => node.id === 'native:two')?.status).toBe('running');
    expect(route.nodes.some(node => node.status === 'passed')).toBe(false);
    expect(route.partial).toBe(true);
  });

  it('uses public entries only, including local checks without promoting them to accepted proof', () => {
    const storage = new WebStorage();
    const hidden = 'private-output';
    const actions = [
      action(1, { kind: 'reasoning', textSource: 'summary', text: hidden }),
      action(2, { kind: 'message', phase: 'started', text: hidden }),
      action(3, { kind: 'message', textSource: undefined, text: hidden }),
      action(4, { kind: 'command', command: hidden, output: hidden }),
      action(5, { kind: 'plan', text: 'Compare two cases' }),
      action(6, { kind: 'edit', changes: [{ path: './RESEARCH.md', change: 'update', diff: hidden }] }),
      action(7, {
        kind: 'command',
        status: 'failed',
        lean: {
          passed: false,
          messages: [{ severity: 'error', text: 'unsolved goals', file: 'Trial.lean' }],
        },
      }),
      action(8, {
        kind: 'command',
        lean: {
          passed: true,
          messages: [],
          checkedSource: {
            file: 'Trial.lean',
            text: hidden,
            digest: 'hash',
            artifact: 'file',
          },
        },
      }),
      action(9, { kind: 'command', found: [{ query: 'map_add', names: [], total: 0 }] }),
      action(10, { withheld: true, text: hidden }),
    ];
    for (const item of actions) storage.saveAction('owner', 'run', item);
    const trajectories = new WebTrajectories(storage);
    const page = trajectories.page('owner', 'run', { after: 0, since: 0 }, { count: actions.length });
    expect(JSON.stringify(page)).not.toContain(hidden);
    expect(page.research?.entries.map(entry => entry.sequence)).toEqual([5, 6, 7, 8, 9]);
    const data = mergeTrajectory(emptyTrajectory(), page);
    data.context.targets = ['Test.goal'];
    const steps = buildTrajectory({ data, status: 'running', createdAt: action(0).at });
    const route = recordedSolutionRoute({ id: 'run', data, steps, status: 'running' });
    const node = (id: string) => route.nodes.find(item => item.id === id);
    expect(node('research:7')?.summary).toBe('unsolved goals');
    expect(node('research:7')?.parentId).toEqual(node('research:8')?.parentId);
    expect(route.edges).toContainEqual({ from: 'research:7', to: 'research:8', kind: 'sequence' });
    expect(route.edges.some(edge => edge.kind === 'dependency' || edge.kind === 'integration')).toBe(false);
    expect(node('research:8')?.status).toBe('recorded');
    for (const id of ['target:Test.goal', 'proof', 'evaluation']) expect(node(id)?.status).toBe('pending');
    expect(
      researchEntry(action(11, { kind: 'command', lean: { passed: false, timedOut: true, messages: [] } }))?.result,
    ).toBe('timeout');
  });

  it('keeps earlier checks and the latest report through pagination, a truncated run and cache eviction', () => {
    const storage = new WebStorage();
    for (let sequence = 1; sequence <= 310; sequence++)
      storage.saveAction(
        'owner',
        'run',
        sequence === 2 ? action(sequence, { kind: 'command', lean: { passed: true, messages: [] } }) : action(sequence),
      );
    const trajectories = new WebTrajectories(storage, 1);
    const read = (dropped: number, current = emptyTrajectory()) => {
      for (let chunk = 0; chunk < 5; chunk++) {
        const page = trajectories.page(
          'owner',
          'run',
          { after: current.cursor, since: current.revision, instance: current.instance },
          { count: 310, dropped },
        );
        current = mergeTrajectory(current, page);
        if (!page.more) return current;
      }
      throw new Error('pagination did not finish');
    };
    const initial = read(4000);
    expect(initial.research?.partial).toBe(true);
    expect(initial.research?.entries.at(-1)?.sequence).toBe(310);
    storage.saveResearchTail('owner', 'run', action(4311));
    storage.saveResearchTail('owner', 'run', action(4312, { text: action(4311).text }));
    const updated = read(4002, initial);
    const ids = updated.research!.entries.map(item => item.sequence);
    expect(ids).toContain(2);
    expect(ids.at(-1)).toBe(4312);
    expect(ids).not.toContain(4311);
    expect(ids.length).toBeLessThan(50);
    expect(
      trajectories.page(
        'owner',
        'run',
        { after: updated.cursor, since: updated.revision, instance: updated.instance },
        { count: 310, dropped: 4002 },
      ).research,
    ).toBeUndefined();
    expect(
      trajectories.page('other', 'run', { after: 0, since: 0 }, { count: 0, dropped: 4002 }).research?.entries,
    ).toEqual([]);
    expect(read(4002, updated).research).toEqual(updated.research);
  });
});
