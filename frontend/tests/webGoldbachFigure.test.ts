import { describe, expect, it } from 'vitest';
import { goldbachData, goldbachLimit, primePairs } from '../apps/web/client/goldbachData';

describe('Goldbach figure', () => {
  it('draws each partition once, including the diagonal', () => {
    expect(primePairs(4)).toEqual([2]);
    expect(primePairs(10)).toEqual([3, 5]);
    const partitions = primePairs(360);
    expect(new Set(partitions).size).toBe(partitions.length);
    expect(partitions.length * 2).toBe(goldbachData().counts[360]);
    expect(partitions.every(left => left < 180 && 360 - left > 180)).toBe(true);
  });

  it('counts an equal pair once and distinct ordered pairs twice', () => {
    const { counts, first } = goldbachData();
    expect(counts[4]).toBe(1);
    expect(counts[10]).toBe(3);
    expect(counts[100]).toBe(12);
    expect(first[100]).toBe(3);
    const prime = (value: number) => {
      for (let divisor = 2; divisor * divisor <= value; divisor++) if (value % divisor === 0) return false;
      return value >= 2;
    };
    const valid = Array.from({ length: goldbachLimit / 2 - 1 }, (_, index) => 4 + index * 2).every(
      value => prime(first[value]!) && prime(value - first[value]!) && counts[value]! > 0,
    );
    expect(valid).toBe(true);
  });
});
