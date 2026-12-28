import { type WebSampleFile } from '../../apps/web/sample';
import { loadCooperativeSample } from '../../tests/helpers/cooperativeSample';

/** English user/Agent content for the language audit; server event messages stay Chinese and must be translated. */
export function englishAuthoredSample(): WebSampleFile {
  const sample = loadCooperativeSample();
  const authored = new Map([
    [sample.run.title, 'Archived collaboration'],
    [sample.run.model, 'Offline test agent'],
    [
      '证明两个自然数同余定理，保持原题声明不变。根据 Lean 反馈修复候选，并验收完整原题。',
      'Prove both congruences without changing their statements. Repair the candidate from Lean feedback and check the whole original problem.',
    ],
    ['证明 Tutorial.cube_mod_six：化简底数后核对模六的余数。', 'Prove Tutorial.cube_mod_six: reduce the base and check the residues modulo six.'],
    ['证明 Tutorial.fifth_mod_thirty：使用 Nat.mod_lt 限定余数范围，再枚举三十种余数。', 'Prove Tutorial.fifth_mod_thirty by bounding the remainder with Nat.mod_lt and checking all thirty cases.'],
    [
      '先证 cube_mod_six：先用 Nat.pow_mod，再逐个核对模 6 的余数。另一个定理先不要动。',
      'Prove cube_mod_six first: use Nat.pow_mod and check each residue modulo 6. Leave the other theorem unchanged for now.',
    ],
    [
      '请把对这份完整证明的审阅结论交上来。最后是否通过，以独立的 Lean 验收为准。',
      'Submit the review of this complete proof. Independent Lean acceptance determines the final outcome.',
    ],
    [
      '审阅者看过了两个定理的完整证明，同意提交。最终是否通过，仍以独立的 Lean 验收为准。',
      'The reviewer checked both complete proofs and approved submission. Independent Lean acceptance determines the final outcome.',
    ],
    ['直接证明两个固定目标。', 'Prove both fixed targets directly.'],
    [
      '两个定理都用标准库里的直接证明；第二个等人修改计划后再开始。',
      'Use finite residue checks for both theorems; start the second after the human plan revision.',
    ],
  ]);
  const english = (value: unknown): unknown => {
    if (typeof value === 'string') {
      let text = value;
      for (const [original, replacement] of authored) text = text.replaceAll(original, replacement);
      return text;
    }
    if (Array.isArray(value)) return value.map(english);
    if (value && typeof value === 'object')
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, english(item)]));
    return value;
  };
  return english(sample) as WebSampleFile;
}
