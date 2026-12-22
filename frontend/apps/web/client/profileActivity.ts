import type { ResearchContribution, ResearchProjectSummary } from '../researchProjectTypes';

// Give each local calendar date a stable index, including 23- and 25-hour days.
const dayMs = 86_400_000;
export function calendarDay(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayMs;
}

export function dayDate(day: number) {
  const utc = new Date(day * dayMs);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

export type ActivityRange = { start: number; end: number };

export function contributionCalendar(records: ResearchContribution[], today: number, duration: number) {
  const first = today - duration + 1;
  const counts = new Map<number, number>();
  const projects = new Set<string>();
  let total = 0;
  for (const entry of records) {
    const day = calendarDay(new Date(entry.createdAt));
    if (!Number.isFinite(day) || day < first || day > today) continue;
    counts.set(day, (counts.get(day) ?? 0) + 1);
    if (entry.projectId) projects.add(entry.projectId);
    total++;
  }
  const offset = (dayDate(first).getDay() + 6) % 7;
  const weeks = Math.ceil((duration + offset) / 7);
  const days = Array.from({ length: duration }, (_, index) => {
    const day = first + index;
    return { day, count: counts.get(day) ?? 0, week: Math.floor((index + offset) / 7), row: (index + offset) % 7 };
  });
  let streak = 0;
  let longest = 0;
  const months: (ActivityRange & { week: number; count: number })[] = [];
  for (const day of days) {
    streak = day.count ? streak + 1 : 0;
    longest = Math.max(longest, streak);
    const month = months.at(-1);
    if (!month || dayDate(day.day).getDate() === 1) {
      months.push({ start: day.day, end: day.day, week: day.week, count: day.count });
    } else {
      month.end = day.day;
      month.count += day.count;
    }
  }
  return { days, weeks, months, total, activeDays: counts.size, projectCount: projects.size, longest };
}

/** Only count visible projects on which both people hold a research role. */
export function projectCollaborators(projects: ResearchProjectSummary[], personId: string) {
  const peers = new Map<string, { id: string; name: string; profileVisible: boolean; projects: Set<string> }>();
  for (const project of projects) {
    const team = project.members.filter(member => member.role === 'collaborator');
    if (project.owner.id !== personId && !team.some(member => member.researcherId === personId)) continue;
    const members = [
      { researcherId: project.owner.id, displayName: project.owner.displayName, profileVisible: false },
      ...team.filter(member => member.profileVisible),
    ];
    for (const member of members) {
      const id = member.researcherId;
      if (id === personId || !member.displayName?.trim()) continue;
      const peer = peers.get(id) ?? {
        id,
        name: member.displayName,
        profileVisible: false,
        projects: new Set<string>(),
      };
      if (member.profileVisible) {
        peer.name = member.displayName;
        peer.profileVisible = true;
      }
      peer.projects.add(project.id);
      peers.set(id, peer);
    }
  }
  return [...peers.values()].sort((a, b) => b.projects.size - a.projects.size || a.name.localeCompare(b.name));
}

/** Eight rolling seven-day intervals, ending with today in the viewer's time zone. */
export function projectActivity(records: ResearchContribution[], today: number) {
  const byProject = new Map<string, { total: number; weeks: number[] }>();
  for (const record of records) {
    if (!record.projectId) continue;
    const entry = byProject.get(record.projectId) ?? { total: 0, weeks: Array<number>(8).fill(0) };
    entry.total++;
    const age = today - calendarDay(new Date(record.createdAt));
    if (age >= 0 && age < 56) entry.weeks[7 - Math.floor(age / 7)]++;
    byProject.set(record.projectId, entry);
  }
  return byProject;
}
