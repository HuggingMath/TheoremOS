import { acceptedLines, lessons, prelude, proofAt, rejectedLines, type Lesson } from './sets';

// The proof corpus is generated separately so a student's download contains only their work.
export function checkPaths() {
  const code: string[] = [prelude];
  const counts: Record<string, number> = {};
  let goals = 0;
  let rejections = 0;
  function visit(lesson: Lesson, answers: string[]) {
    const { move, text } = proofAt(lesson, answers, true);
    if (move) {
      goals++;
      rejections += rejectedLines(move).length;
      for (const answer of acceptedLines(move)) visit(lesson, [...answers, answer]);
      return;
    }
    const id = (counts[lesson.name] ?? 0) + 1;
    counts[lesson.name] = id;
    const name = lesson.name + '_' + id;
    code.push(text.replace('theorem ' + lesson.name + ' :', 'theorem ' + name + ' :'), '#print axioms ' + name);
  }
  for (const lesson of lessons) visit(lesson, []);
  code.push('end SetSteps\n');
  return { source: code.join('\n\n'), summary: { counts, goals, rejections } };
}
