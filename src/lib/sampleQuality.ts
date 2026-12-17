// What the sample quality cards (step 3's result, step 4's score sections)
// say about class pairs and about classes that are short of samples.

/** The pairs below the good threshold, least separable first, cut to `max`. */
export const lowestProblemPairs = (
  result: SampleQualityResult,
  max: number,
): { shown: SampleQualityPair[]; hiddenCount: number } => {
  const sorted = result.problem_pairs
    .slice()
    .sort((a, b) => a.TD_Distance - b.TD_Distance);

  return {
    shown: sorted.slice(0, max),
    hiddenCount: Math.max(sorted.length - max, 0),
  };
};

/**
 * "*" for a class the backend lists as short of samples (LOW_PIXEL_COUNT in
 * its separability_summary.py), otherwise "". Every pair with such a class
 * may have an unreliable result; the cards explain the mark in a footnote.
 * Pair ids arrive as strings and class ids as numbers.
 */
export const lowSampleMark = (
  result: SampleQualityResult,
  classId: string | number,
) =>
  (result.low_sample_classes ?? []).some(
    (item) => String(item.class_id) === String(classId),
  )
    ? "*"
    : "";
