import { describe, expect, it, vi } from "vitest";
import {
  attachSwipeClip,
  clampSwipeRatio,
  clipRect,
  initialSwipeRatio,
  swipeBounds,
  SWIPE_MAX,
  SWIPE_MIN,
} from "./mapSwipe";

describe("divider position", () => {
  it("keeps the divider on the map", () => {
    expect(clampSwipeRatio(-1)).toBe(SWIPE_MIN);
    expect(clampSwipeRatio(2)).toBe(SWIPE_MAX);
    expect(clampSwipeRatio(0.4)).toBe(0.4);
    expect(clampSwipeRatio(Number.NaN)).toBe(0.5);
  });

  it("starts midway between the panel and the right edge", () => {
    // 1920 px screen: map box 16..1904, panel right edge 732 → bar at 1318 px
    expect(initialSwipeRatio(16, 1888, 732)).toBeCloseTo((1318 - 16) / 1888, 4);
    // panel wider than the map: fall back to the middle
    expect(initialSwipeRatio(16, 600, 900)).toBe(0.5);
    // nothing measured yet
    expect(initialSwipeRatio(0, 0, 0)).toBe(0.5);
  });
});

describe("divider range", () => {
  it("keeps the divider clear of the wizard panel, which would hide its handle", () => {
    const [min, max] = swipeBounds(16, 1888, 732);
    expect(min).toBeCloseTo((732 + 24 - 16) / 1888, 4);
    expect(max).toBe(SWIPE_MAX);
    expect(clampSwipeRatio(0.1, min, max)).toBe(min);
    expect(clampSwipeRatio(0.6, min, max)).toBe(0.6);
    expect(clampSwipeRatio(Number.NaN, min, max)).toBe(0.5);
  });

  it("uses the whole map when there is no panel over it", () => {
    expect(swipeBounds(16, 1888, 0)).toEqual([SWIPE_MIN, SWIPE_MAX]);
    expect(swipeBounds(16, 1888, 16)).toEqual([SWIPE_MIN, SWIPE_MAX]);
  });

  it("still lets the divider move when the panel covers nearly all of the map", () => {
    expect(swipeBounds(16, 700, 732)).toEqual([SWIPE_MIN, SWIPE_MAX]);
    expect(swipeBounds(0, 0, 0)).toEqual([SWIPE_MIN, SWIPE_MAX]);
  });
});

describe("clip", () => {
  it("clips each side to its half and never returns a negative size", () => {
    expect(clipRect("left", 0.25, 800, 600)).toEqual([0, 0, 200, 600]);
    expect(clipRect("right", 0.25, 800, 600)).toEqual([200, 0, 600, 600]);
    expect(clipRect("right", 1, 800, 600)).toEqual([800, 0, 0, 600]);
    expect(clipRect("left", 0, 800, 600)).toEqual([0, 0, 0, 600]);
    expect(clipRect("left", 2, 800, 600)).toEqual([0, 0, 800, 600]);
    expect(clipRect("right", -1, 800, 600)).toEqual([0, 0, 800, 600]);
  });

  const fakeLayer = () => {
    const handlers = new Map<string, (event: unknown) => void>();
    return {
      handlers,
      on: vi.fn((type: string, handler: (event: unknown) => void) => {
        handlers.set(type, handler);
      }),
      un: vi.fn((type: string, handler: (event: unknown) => void) => {
        if (handlers.get(type) === handler) handlers.delete(type);
      }),
    };
  };

  const fakeEvent = () => {
    const context = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      clip: vi.fn(),
    };
    return {
      context,
      // 2 device pixels per CSS pixel
      inversePixelTransform: [2, 0, 0, 2, 0, 0],
      frameState: { size: [800, 600] },
    };
  };

  it("clips a layer to its side of the divider, in the canvas's own pixels", () => {
    const layer = fakeLayer();
    let ratio = 0.25;
    attachSwipeClip(layer as never, "right", () => ratio);

    const event = fakeEvent();
    layer.handlers.get("prerender")?.(event);

    expect(event.context.save).toHaveBeenCalledTimes(1);
    expect(event.context.moveTo).toHaveBeenCalledWith(400, 0);
    expect(event.context.lineTo.mock.calls).toEqual([
      [1600, 0],
      [1600, 1200],
      [400, 1200],
    ]);
    expect(event.context.clip).toHaveBeenCalledTimes(1);
    expect(event.context.restore).not.toHaveBeenCalled();

    layer.handlers.get("postrender")?.(event);
    expect(event.context.restore).toHaveBeenCalledTimes(1);

    // The ratio is read on every frame, so dragging needs no re-attach.
    ratio = 0.5;
    const next = fakeEvent();
    layer.handlers.get("prerender")?.(next);
    expect(next.context.moveTo).toHaveBeenCalledWith(800, 0);
  });

  it("stops clipping once detached", () => {
    const layer = fakeLayer();
    const detach = attachSwipeClip(layer as never, "left", () => 0.5);
    expect(layer.handlers.size).toBe(2);

    detach();
    expect(layer.handlers.size).toBe(0);
  });

  it("only undoes a clip it applied", () => {
    const layer = fakeLayer();
    attachSwipeClip(layer as never, "left", () => 0.5);

    const event = { ...fakeEvent(), frameState: null };
    layer.handlers.get("prerender")?.(event);
    layer.handlers.get("postrender")?.(event);

    expect(event.context.save).not.toHaveBeenCalled();
    expect(event.context.restore).not.toHaveBeenCalled();
  });

  it("leaves a frame without a 2D canvas alone", () => {
    const layer = fakeLayer();
    attachSwipeClip(layer as never, "left", () => 0.5);

    expect(() =>
      layer.handlers.get("prerender")?.({ context: null, frameState: null }),
    ).not.toThrow();
    expect(() =>
      layer.handlers.get("postrender")?.({ context: null }),
    ).not.toThrow();
  });
});
