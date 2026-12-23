// What the sample quality cards (step 3's result, step 4's score sections)
// say about class pairs.

/** The two class names of a pair, which is all a card shows of it. */
export type ClassPairNames = Pick<
  SampleQualityPair,
  "Class1_Name" | "Class2_Name"
>;

/**
 * The pairs a card lists as hard to tell apart, cut to `max`: first the pairs
 * Transformed Divergence puts below the good threshold, least separable
 * first, then the pairs with a class short of samples that the silhouette
 * score puts below good (TD cannot rank those).
 */
export const lowestProblemPairs = (
  result: SampleQualityResult,
  max: number,
): {
  shown: ClassPairNames[];
  hiddenCount: number;
  /** Whether the silhouette score chose any of the pairs. */
  usesSilhouette: boolean;
} => {
  const byTd = result.problem_pairs
    .slice()
    .sort((a, b) => a.TD_Distance - b.TD_Distance);
  const bySilhouette = (result.small_sample_pairs ?? [])
    .slice()
    .sort((a, b) => a.Silhouette_Score - b.Silhouette_Score);
  const pairs: ClassPairNames[] = [...byTd, ...bySilhouette];

  return {
    shown: pairs.slice(0, max),
    hiddenCount: Math.max(pairs.length - max, 0),
    usesSilhouette: bySilhouette.length > 0,
  };
};
