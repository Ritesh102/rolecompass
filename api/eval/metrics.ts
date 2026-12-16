export function precisionAtK(relevant: boolean[], k: number): number {
  const slice = relevant.slice(0, k);
  if (slice.length === 0) return 0;
  return slice.filter(Boolean).length / slice.length;
}

export function recallAtK(relevant: boolean[], totalRelevant: number, k: number): number {
  if (totalRelevant === 0) return 0;
  const hits = relevant.slice(0, k).filter(Boolean).length;
  return hits / totalRelevant;
}

export function averagePrecision(relevant: boolean[]): number {
  let hits = 0;
  let sum = 0;
  relevant.forEach((isRel, idx) => {
    if (isRel) {
      hits += 1;
      sum += hits / (idx + 1);
    }
  });
  const total = relevant.filter(Boolean).length;
  return total === 0 ? 0 : sum / total;
}

export function ndcgAtK(grades: number[], k: number): number {
  const slice = grades.slice(0, k);
  const dcg = slice.reduce((acc, g, i) => acc + ((2 ** g - 1) / Math.log2(i + 2)), 0);
  const ideal = [...grades].sort((a, b) => b - a).slice(0, k);
  const idcg = ideal.reduce((acc, g, i) => acc + ((2 ** g - 1) / Math.log2(i + 2)), 0);
  return idcg === 0 ? 0 : dcg / idcg;
}

export function mrr(relevant: boolean[]): number {
  const idx = relevant.findIndex(Boolean);
  return idx === -1 ? 0 : 1 / (idx + 1);
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
