import { describe, expect, it } from 'vitest';
import {
  calendarDay,
  contributionCalendar,
  dayDate,
  projectActivity,
  projectCollaborators,
} from '../apps/web/client/profileActivity';
import type { ResearchContribution, ResearchProjectSummary } from '../apps/web/researchProjectTypes';

const entry = (createdAt: string, projectId?: string): ResearchContribution => ({
  id: createdAt,
  author: { id: 'member', displayName: 'Member' },
  createdAt,
  projectId,
  summary: 'A contribution',
  kind: 'discussion',
  evidenceRefs: [],
});

describe('profile contribution calendar', () => {
  it('counts local days and distinct projects in an inclusive rolling window', () => {
    const today = calendarDay(new Date(2026, 2, 9));
    const activity = contributionCalendar(
      [
        entry('2026-03-07T23:59:59', 'old'),
        entry('2026-03-08T00:00:00', 'one'),
        entry('2026-03-08T23:59:59', 'one'),
        entry('2026-03-09T00:00:00', 'two'),
        entry('2026-03-09T12:00:00'),
        entry('2026-03-10T00:00:00', 'future'),
        entry('invalid'),
      ],
      today,
      2,
    );
    expect(activity).toMatchObject({ total: 4, activeDays: 2, projectCount: 2, weeks: 2, longest: 2 });
    expect(activity.days).toEqual([
      { day: today - 1, count: 2, row: 6, week: 0 },
      { day: today, count: 2, row: 0, week: 1 },
    ]);
  });

  it('keeps empty cells and leap days aligned across years', () => {
    const today = calendarDay(new Date(2025, 0, 1));
    const calendar = contributionCalendar([], today, 365);
    expect(calendar.days).toHaveLength(365);
    expect(calendar.activeDays).toBe(0);
    expect(calendar.longest).toBe(0);
    expect(calendar.days.at(-1)?.row).toBe(2);
    expect(calendar.days.some(item => dayDate(item.day).toDateString() === 'Thu Feb 29 2024')).toBe(true);
  });

  it('clips partial months to the selected window and resets streaks on inactive days', () => {
    const today = calendarDay(new Date(2026, 0, 3));
    const records = [5, 4, 3, 3, 2, 0].map(age => entry(dayDate(today - age).toISOString()));
    const activity = contributionCalendar(records, today, 5);
    expect(activity.longest).toBe(3);
    expect(activity.months).toMatchObject([
      { start: today - 4, end: today - 3, count: 3 },
      { start: today - 2, end: today, count: 2 },
    ]);
  });
});

describe('member research projects', () => {
  it('keeps the full project total while charting only the last eight local weeks', () => {
    const today = calendarDay(new Date(2026, 2, 10));
    const records = [0, 6, 7, 55, 56].map(age => entry(dayDate(today - age).toISOString(), 'one'));
    const totals = projectActivity([...records, entry(dayDate(today).toISOString())], today);
    expect([...totals]).toEqual([['one', { total: 5, weeks: [1, 0, 0, 0, 0, 0, 1, 2] }]]);
  });

  it('counts each shared project once and links only peers with visible profiles', () => {
    const project = (
      id: string,
      owner: string,
      members: ResearchProjectSummary['members'],
    ): ResearchProjectSummary => ({
      id,
      title: id,
      description: '',
      fields: [],
      visibility: 'public',
      owner: { id: owner, displayName: owner },
      members,
      revision: 1,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      permissions: { manage: false, edit: false, discuss: false, member: false },
    });
    const collaborator = (researcherId: string) => ({
      researcherId,
      role: 'collaborator' as const,
      displayName: researcherId,
      profileVisible: true,
    });
    const owned = project('a', 'me', [
      collaborator('Ada'),
      { ...collaborator('reader'), role: 'reader' },
      { ...collaborator('private'), profileVisible: false },
    ]);
    const joined = project('b', 'Ada', [collaborator('me')]);
    const other = project('c', 'owner', [collaborator('me')]);
    const reading = project('d', 'unrelated', [{ ...collaborator('me'), role: 'reader' }, collaborator('Ada')]);
    const peers = projectCollaborators([joined, owned, owned, other, reading], 'me');
    expect(peers).toEqual([
      { id: 'Ada', name: 'Ada', profileVisible: true, projects: new Set(['a', 'b']) },
      { id: 'owner', name: 'owner', profileVisible: false, projects: new Set(['c']) },
    ]);
  });
});
