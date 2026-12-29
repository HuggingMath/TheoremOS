import { z } from 'zod';
import { sourceHash } from '../../apps/web/client/researchProblemDraft';

const line = z.number().int().positive().safe();
const step = z.object({
  step: line,
  sourceLine: line,
  quote: z.string(),
  given: z.boolean(),
  issue: z.boolean(),
  category: z.enum(['math', 'condition', 'uncertain', 'citation']).optional(),
  guidance: z.array(z.string()).optional(),
  impact: z.enum(['dependent', 'unclear', 'separate']).optional(),
  uses: z.array(line).optional(),
  leanStatus: z.string(),
  ai: z
    .object({
      basis: z.string(),
      conditions: z.string(),
      next: z.string(),
      verdict: z.enum(['sound', 'incorrect', 'gap', 'uncertain']),
    })
    .optional(),
  arithmetic: z
    .object({ lean: z.string().optional(), variable: z.string(), witness: z.object({ x: z.number() }).optional() })
    .optional(),
  referenceGap: z.string().optional(),
  appeals: z
    .array(
      z.object({
        decision: z.enum(['upheld', 'withdrawn', 'uncertain']),
        reason: z.string(),
        opinion: z.object({ basis: z.string(), next: z.string() }).optional(),
      }),
    )
    .optional(),
});
const schema = z.object({
  schema: z.literal('theoremos.informal-proof.v1'),
  manuscriptSha256: z.string().regex(/^[a-f0-9]{64}$/),
  scope: z.string(),
  manuscript: z.object({
    problem: z.string(),
    text: z.string(),
    premiseCount: z.number().int().nonnegative(),
    problemGiven: z.boolean().optional(),
    citations: z.array(z.object({ label: z.string(), quote: z.string() })),
  }),
  model: z.object({ aligned: z.boolean() }).optional(),
  steps: z.array(step).min(1),
  first: line.nullable(),
  reviewOrder: z.array(line).optional(),
});
export type ProofReport = z.infer<typeof schema>;
export async function readProof(value: unknown): Promise<ProofReport> {
  const data = schema.parse(value);
  // Bind the source to the exact serialized manuscript, including older optional fields and references.
  const raw = (value as { manuscript: unknown }).manuscript;
  if ((await sourceHash(JSON.stringify(raw))) !== data.manuscriptSha256) throw Error('manuscript');
  const rows = data.manuscript.text
    .split(/\r?\n/u)
    .map((quote, i) => ({ quote, sourceLine: i + 1 }))
    .filter(row => row.quote.trim());
  const { steps, reviewOrder } = data;
  if (
    rows.length !== steps.length ||
    data.manuscript.premiseCount > rows.length ||
    data.first !== (steps.find(s => s.issue)?.step ?? null)
  )
    throw Error('mapping');
  for (const [i, s] of steps.entries()) {
    if (
      s.step !== i + 1 ||
      s.sourceLine !== rows[i]!.sourceLine ||
      s.quote !== rows[i]!.quote ||
      s.given !== i < data.manuscript.premiseCount ||
      s.uses?.some(n => n >= s.step)
    )
      throw Error('line');
  }
  if (reviewOrder) {
    const marked = steps.filter(s => s.category);
    if (
      reviewOrder.length !== marked.length ||
      new Set(reviewOrder).size !== marked.length ||
      reviewOrder.some(n => !steps[n - 1]?.category) ||
      steps.some(s => s.issue && (!s.category || s.category === 'citation'))
    )
      throw Error('order');
  }
  return data;
}
export function issueOrder(report: ProofReport) {
  return report.reviewOrder ?? report.steps.filter(s => s.issue).map(s => s.step);
}
