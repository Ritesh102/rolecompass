// @ts-nocheck
export type RankingWeights = {
  skillAlignment: number;
  responsibilityAlignment: number;
  careerGoalAlignment: number;
  locationWorkAlignment: number;
  experienceAlignment: number;
};

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  skillAlignment: 0.3,
  responsibilityAlignment: 0.25,
  careerGoalAlignment: 0.2,
  locationWorkAlignment: 0.15,
  experienceAlignment: 0.1,
};

export function assertWeightsSumToOne(weights: RankingWeights): void {
  const sum =
    weights.skillAlignment +
    weights.responsibilityAlignment +
    weights.careerGoalAlignment +
    weights.locationWorkAlignment +
    weights.experienceAlignment;
  if (Math.abs(sum - 1) > 0.001) {
    throw new Error(`Ranking weights must sum to 1, got ${sum}`);
  }
}
