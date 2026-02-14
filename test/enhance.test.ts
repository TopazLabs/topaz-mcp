/**
 * Tests for the enhance tool — size resolution and model selection.
 */
import { describe, it, expect } from "vitest";
import { resolveSize } from "../packages/mcp/src/tools/enhance.js";
import { autoSelectModel, DEFAULT_TARGET_WIDTH } from "../packages/mcp/src/api/models.js";

// ---------------------------------------------------------------------------
// resolveSize
// ---------------------------------------------------------------------------

describe("resolveSize", () => {
  const origW = 1920;
  const origH = 1080;

  it("auto-upscales to 2K when under 2K", () => {
    const result = resolveSize(undefined, origW, origH);
    expect(result.width).toBe(DEFAULT_TARGET_WIDTH);
    expect(result.height).toBe(Math.round(origH * (DEFAULT_TARGET_WIDTH / origW)));
  });

  it("keeps 1x when already 2K+", () => {
    const result = resolveSize(undefined, 2500, 1400);
    expect(result.width).toBe(2500);
    expect(result.height).toBe(1400);
  });

  it("handles empty size object same as undefined", () => {
    const result = resolveSize({}, origW, origH);
    expect(result.width).toBe(DEFAULT_TARGET_WIDTH);
  });

  it("uses exact dimensions when both width and height given", () => {
    const result = resolveSize({ width: 800, height: 600 }, origW, origH);
    expect(result.width).toBe(800);
    expect(result.height).toBe(600);
  });

  it("scales proportionally from width only", () => {
    const result = resolveSize({ width: 960 }, origW, origH);
    expect(result.width).toBe(960);
    expect(result.height).toBe(Math.round(origH * (960 / origW)));
  });

  it("scales proportionally from height only", () => {
    const result = resolveSize({ height: 540 }, origW, origH);
    expect(result.height).toBe(540);
    expect(result.width).toBe(Math.round(origW * (540 / origH)));
  });

  it("applies scale factor", () => {
    const result = resolveSize({ scale: 2 }, origW, origH);
    expect(result.width).toBe(origW * 2);
    expect(result.height).toBe(origH * 2);
  });

  it("applies fractional scale factor", () => {
    const result = resolveSize({ scale: 0.5 }, origW, origH);
    expect(result.width).toBe(Math.round(origW * 0.5));
    expect(result.height).toBe(Math.round(origH * 0.5));
  });
});

// ---------------------------------------------------------------------------
// autoSelectModel
// ---------------------------------------------------------------------------

describe("autoSelectModel", () => {
  it("always selects Standard V2", () => {
    expect(autoSelectModel(320).model).toBe("Standard V2");
    expect(autoSelectModel(1920).model).toBe("Standard V2");
    expect(autoSelectModel(7680).model).toBe("Standard V2");
  });

  it("always enables face enhancement", () => {
    expect(autoSelectModel(320).faceEnhancement).toBe(true);
    expect(autoSelectModel(7680).faceEnhancement).toBe(true);
  });
});
