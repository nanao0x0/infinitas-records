const thresholds = [
  { label: "F", ninths: 0 },
  { label: "E", ninths: 2 },
  { label: "D", ninths: 3 },
  { label: "C", ninths: 4 },
  { label: "B", ninths: 5 },
  { label: "A", ninths: 6 },
  { label: "AA", ninths: 7 },
  { label: "AAA", ninths: 8 },
] as const;

export const djLevels = thresholds.map(({ label }) => label).reverse();

const targets = [...thresholds, { label: "MAX", ninths: 9 }] as const;

function minimumScore(maxScore: number, ninths: number) {
  return Math.ceil((maxScore * ninths) / 9);
}

export function getDjLevelThresholds(maxScore: number) {
  return thresholds.map(({ label, ninths }) => ({ label, score: minimumScore(maxScore, ninths) }));
}

export function getDjLevel(score: number | null, notes: number | null) {
  if (notes == null || notes <= 0 || score == null) return null;
  const maxScore = notes * 2;
  if (score < 0 || score > maxScore) return null;

  const scaledScore = score * 9;
  const level = thresholds.findLast(({ ninths }) => scaledScore >= maxScore * ninths)!;
  // Check the exact midpoint between adjacent targets, favoring the higher one on a tie.
  const target = targets.findLast(({ ninths }, index) => {
    const previous = targets[index - 1];
    return !previous || scaledScore * 2 >= maxScore * (previous.ninths + ninths);
  })!;
  const delta = score - minimumScore(maxScore, target.ninths);
  const sign = delta < 0 || target.label === "MAX" ? "-" : "+";

  return {
    rank: level.label,
    difference: `${target.label}${sign}${String(Math.abs(delta)).padStart(4, "0")}`,
  };
}
