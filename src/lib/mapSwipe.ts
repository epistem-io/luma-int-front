// The split map of Identify Change: Map 1's imagery is shown left of a
// draggable divider and Map 2's right of it.
import { getRenderPixel } from "ol/render";
import type RenderEvent from "ol/render/Event";
import type TileLayer from "ol/layer/Tile";

// The divider stays a little inside the map so its handle can always be
// grabbed.
export const SWIPE_MIN = 0.02;
export const SWIPE_MAX = 0.98;

export type SwipeSide = "left" | "right";

/** Where the divider is, as a share of the map's width (0 = left edge). */
export const clampSwipeRatio = (
  ratio: number,
  min = SWIPE_MIN,
  max = SWIPE_MAX,
): number => {
  if (Number.isNaN(ratio)) return 0.5;
  return Math.min(max, Math.max(min, ratio));
};

// Space kept between the wizard panel and the divider.
const PANEL_GAP_PX = 24;
// Above this the panel leaves the divider too little room to be useful.
const MAX_PANEL_SHARE = 0.9;

// How far the divider may go. The wizard panel lies over the left of the
// map: a divider dragged under it would hide its own handle, so the range
// starts just right of the panel. Without a panel over the map (or with one
// covering nearly all of it) the whole map is used.
export const swipeBounds = (
  mapLeft: number,
  mapWidth: number,
  panelRight: number,
): [number, number] => {
  if (mapWidth <= 0 || panelRight <= mapLeft) return [SWIPE_MIN, SWIPE_MAX];
  const min = (panelRight + PANEL_GAP_PX - mapLeft) / mapWidth;
  return min > MAX_PANEL_SHARE
    ? [SWIPE_MIN, SWIPE_MAX]
    : [Math.max(SWIPE_MIN, min), SWIPE_MAX];
};

// The wizard panel covers the left of the map, so the divider starts in the
// middle of what is left: halfway between the panel and the map's right edge.
export const initialSwipeRatio = (
  mapLeft: number,
  mapWidth: number,
  panelRight: number,
): number => {
  const mapRight = mapLeft + mapWidth;
  if (mapWidth <= 0 || panelRight >= mapRight) return 0.5;
  const start = Math.max(panelRight, mapLeft);
  return clampSwipeRatio(((start + mapRight) / 2 - mapLeft) / mapWidth);
};

/** [x, y, width, height] of one side of the divider on a width × height map. */
export const clipRect = (
  side: SwipeSide,
  ratio: number,
  width: number,
  height: number,
): [number, number, number, number] => {
  const x = Math.min(width, Math.max(0, ratio * width));
  return side === "left" ? [0, 0, x, height] : [x, 0, width - x, height];
};

const is2dContext = (
  context: unknown,
): context is CanvasRenderingContext2D =>
  typeof context === "object" &&
  context !== null &&
  "save" in context &&
  "clip" in context;

// Makes a layer draw only on its side of the divider. getRatio is read on
// every frame, so moving the divider only needs the map to render again.
// Returns the function that removes the clip.
export const attachSwipeClip = (
  layer: TileLayer,
  side: SwipeSide,
  getRatio: () => number,
): (() => void) => {
  // A frame is restored only if this layer clipped it: an unmatched restore
  // would undo a state the map itself saved.
  let isClipped = false;

  const onPrerender = (event: RenderEvent) => {
    const context = event.context;
    const size = event.frameState?.size;
    if (!is2dContext(context) || !size) return;

    const [x, y, width, height] = clipRect(side, getRatio(), size[0], size[1]);
    // Map pixels → this canvas's own pixels (screen density, rotation).
    const corners = [
      [x, y],
      [x + width, y],
      [x + width, y + height],
      [x, y + height],
    ].map((corner) => getRenderPixel(event, corner));

    context.save();
    context.beginPath();
    context.moveTo(corners[0][0], corners[0][1]);
    corners
      .slice(1)
      .forEach((corner) => context.lineTo(corner[0], corner[1]));
    context.closePath();
    context.clip();
    isClipped = true;
  };

  const onPostrender = (event: RenderEvent) => {
    if (!isClipped) return;
    isClipped = false;
    if (is2dContext(event.context)) event.context.restore();
  };

  layer.on("prerender", onPrerender);
  layer.on("postrender", onPostrender);

  return () => {
    layer.un("prerender", onPrerender);
    layer.un("postrender", onPostrender);
  };
};
