import { type Lesson } from './sets';
import type { Translate } from './frame';

export function sample(lesson: Lesson, t: Translate) {
  switch (lesson.name) {
    case 'empty_left':
      return t(
        '任取 x ∈ A ∖ (A ∪ B)，则 x ∈ A 且 x ∉ A ∪ B。于是 x ∈ A ∪ B，矛盾。',
        'Take x ∈ A ∖ (A ∪ B). Then x ∈ A and x ∉ A ∪ B. Thus x ∈ A ∪ B. Contradiction.',
      );
    case 'empty_right':
      return t(
        '任取 x ∈ A ∖ (B ∪ A)，则 x ∈ A，且 x ∉ B ∪ A，这与 x ∈ A 矛盾。',
        'Take x ∈ A ∖ (B ∪ A). Then x ∈ A and x ∉ B ∪ A. This contradicts x ∈ A.',
      );
    case 'exclude_shared_left':
      return t(
        '任取 x ∈ (A ∪ B) ∖ (A ∪ C)，则 x ∈ A ∪ B，且 x ∉ A ∪ C。\n所以 x ∉ A，x ∉ C。故 x ∈ B，从而 x ∈ (B ∖ A) ∖ C。\n反之，取 x ∈ (B ∖ A) ∖ C，则 x ∈ B，x ∉ A，x ∉ C。\n故 x ∈ A ∪ B，x ∉ A ∪ C，从而 x ∈ (A ∪ B) ∖ (A ∪ C)。',
        'Take x ∈ (A ∪ B) ∖ (A ∪ C). Then x ∈ A ∪ B and x ∉ A ∪ C.\nSo x ∉ A and x ∉ C. Hence x ∈ B. Thus x ∈ (B ∖ A) ∖ C.\nConversely, take x ∈ (B ∖ A) ∖ C. Then x ∈ B, x ∉ A and x ∉ C.\nSo x ∈ A ∪ B and x ∉ A ∪ C. Thus x ∈ (A ∪ B) ∖ (A ∪ C).',
      );
    default:
      return t(
        '取 x ∈ (A ∪ C) ∖ (B ∪ C)，则 x ∈ A ∪ C，x ∉ B ∪ C。\n故 x ∉ B，x ∉ C。于是 x ∈ A，x ∈ (A ∖ B) ∖ C。\n反之，取 x ∈ (A ∖ B) ∖ C，则 x ∈ A，x ∉ B，x ∉ C。\n所以 x ∈ A ∪ C，x ∉ B ∪ C，故 x ∈ (A ∪ C) ∖ (B ∪ C)。',
        'Take x ∈ (A ∪ C) ∖ (B ∪ C). Then x ∈ A ∪ C and x ∉ B ∪ C.\nSo x ∉ B and x ∉ C. Thus x ∈ A. Hence x ∈ (A ∖ B) ∖ C.\nConversely, take x ∈ (A ∖ B) ∖ C. Then x ∈ A, x ∉ B and x ∉ C.\nHence x ∈ A ∪ C and x ∉ B ∪ C. Thus x ∈ (A ∪ C) ∖ (B ∪ C).',
      );
  }
}
