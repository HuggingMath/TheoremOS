import { readPolygon, enumerate, expansionData, reverseView, matchOpposite, reverseLabels } from './polygon';
import { join } from 'node:path';
const output = process.argv[2]!;
const raw = readPolygon('2,3,3,1,3,0');
if ('error' in raw) throw Error(raw.error);
const { literal, opposite } = reverseView(raw);
if ('error' in literal) throw Error(literal.error);
const forward = enumerate(raw)!,
  other = enumerate(opposite)!;
const same = matchOpposite(forward, other);
if (!same) throw Error('Relabeling failed');
const verification = { labels: reverseLabels(forward.strip), diagonalsAgreeAfterRelabeling: same };
const records = {};
for (const [name, p, expansion] of [
  ['Original', raw, forward],
  ['Literal', literal, enumerate(literal)!],
  ['Opposite', opposite, other],
] as const) {
  const data = expansionData(p, expansion);
  await Bun.write(join(output, name + '.json'), JSON.stringify(data) + '\n');
  Object.assign(records, {
    [name]: {
      digits: data.digits,
      numerator: data.numerator,
      denominator: data.denominator,
      counts: data.results.map(({ entries, ...summary }) => summary),
    },
  });
  console.log(
    name,
    data.numerator,
    data.denominator,
    data.results.map(x => x.distinct),
  );
}
console.log(verification);
await Bun.write(join(output, 'Results.json'), JSON.stringify({ verification, records }, null, 2) + '\n');
