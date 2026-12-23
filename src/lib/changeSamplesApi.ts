// Identify Change, step 3: the server calls for per-map samples. Generate
// Map sends no map number; here every call says which map it is for.
import {
  LUC_UPDATE_URL,
  TRAINING_DATA_SEPARABILITY_URL,
  TRAINING_DATA_UPDATE_URL,
} from "@/constants";
import type { Marker } from "@/types/marker";
import { MAP_INDEXES, trainingDataPayload } from "./changeSamples";
import type { MapIndex } from "./workflow";

const failure = async (response: Response) => {
  const json = await response.json().catch(() => null);
  return new Error(String(json?.error?.message || response.status));
};

const postJson = async (url: string, body: unknown) => {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await failure(response);
};

// The uploaded-classes flow keeps step 2's edits in the browser and sends
// them before samples are stored. On the server this clears every map's
// stored samples, so storeSamples sends those again right after.
const postClasses = (sessionId: string, classArray: LUCClass[]) =>
  postJson(LUC_UPDATE_URL, {
    session_id: sessionId,
    classes: classArray.map((item) => ({
      id: item.class_id,
      class: item.class_name,
      color: item.class_color,
    })),
  });

/**
 * Stores samples map by map; a map's stored samples are replaced, the other
 * map's are kept. With classesToSync the classes are sent first, so `samples`
 * must then list every map that should still have samples afterwards.
 */
export const storeSamples = async ({
  sessionId,
  classesToSync = null,
  samples,
}: {
  sessionId: string;
  classesToSync?: LUCClass[] | null;
  samples: Partial<Record<MapIndex, Marker[]>>;
}) => {
  if (classesToSync) await postClasses(sessionId, classesToSync);

  // One after the other: the order is the same on every call, and a failure
  // stops before the next map is touched.
  for (const mapIndex of MAP_INDEXES) {
    const markers = samples[mapIndex];
    if (!markers || markers.length === 0) continue;
    await postJson(TRAINING_DATA_UPDATE_URL, {
      session_id: sessionId,
      map_index: mapIndex,
      training_data: trainingDataPayload(markers),
    });
  }
};

/** Removes one map's stored samples; the other map's are kept. */
export const clearSamples = async (sessionId: string, mapIndex: MapIndex) => {
  const params = new URLSearchParams({
    session_id: sessionId,
    map_index: String(mapIndex),
  });
  const response = await fetch(`${TRAINING_DATA_UPDATE_URL}?${params}`, {
    method: "DELETE",
  });
  if (!response.ok) throw await failure(response);
};

/** One map's separability: its stored samples on its own composite. */
export const fetchMapSampleQuality = async (
  sessionId: string,
  mapIndex: MapIndex,
): Promise<SampleQualityResult> => {
  const params = new URLSearchParams({
    session_id: sessionId,
    map_index: String(mapIndex),
  });
  const response = await fetch(`${TRAINING_DATA_SEPARABILITY_URL}?${params}`);
  const json: SampleQualityRes | null = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(String(json?.error?.message || response.status));
  }
  // Null when the backend had nothing to compare (no imagery at the samples,
  // or only one class left with valid pixels).
  if (!json?.sample_quality) {
    throw new Error("The analysis returned no result for these samples");
  }
  return json.sample_quality;
};
