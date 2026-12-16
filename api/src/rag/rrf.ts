// @ts-nocheck
/** Reciprocal Rank Fusion with standard k=60 */
export function reciprocalRankFusion(
  rankedLists: string[][],
  k = 60,
): { id: string; score: number }[] {
  const scores = new Map<string, number>();

  for (const list of rankedLists) {
    list.forEach((id, index) => {
      const contribution = 1 / (k + index + 1);
      scores.set(id, (scores.get(id) ?? 0) + contribution);
    });
  }

  return [...scores.entries()]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score);
}
