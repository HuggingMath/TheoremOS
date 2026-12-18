export const goldbachLimit = 8192;

function primeTable() {
  const prime = new Uint8Array(goldbachLimit + 1).fill(1, 2);
  for (let factor = 2; factor * factor <= goldbachLimit; factor++) {
    if (!prime[factor]) continue;
    for (let composite = factor * factor; composite <= goldbachLimit; composite += factor) prime[composite] = 0;
  }
  return prime;
}

export function primePairs(even: number) {
  const prime = primeTable();
  const pairs: number[] = [];
  for (let left = 2; left <= even / 2; left++) {
    if (prime[left] && prime[even - left]) pairs.push(left);
  }
  return pairs;
}

export function goldbachData() {
  const prime = primeTable();
  const counts = new Uint16Array(goldbachLimit + 1);
  const first = new Uint16Array(goldbachLimit + 1);
  for (let left = 2; left <= goldbachLimit / 2; left++) {
    if (!prime[left]) continue;
    for (let right = left; right <= goldbachLimit - left; right += 2) {
      if (!prime[right]) continue;
      const sum = left + right;
      if (!first[sum]) first[sum] = left;
      counts[sum] = counts[sum]! + (left === right ? 1 : 2);
    }
  }
  return { counts, first };
}
