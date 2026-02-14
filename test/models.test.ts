/**
 * Tests for model definitions and routing logic.
 */
import { describe, it, expect } from "vitest";
import {
  ENHANCE_MODELS,
  isGenerativeEnhanceModel,
  autoSelectModel,
  FOUR_K_WIDTH,
} from "../packages/mcp/src/api/models.js";

describe("ENHANCE_MODELS", () => {
  it("has 10 models total", () => {
    expect(Object.keys(ENHANCE_MODELS)).toHaveLength(10);
  });

  it("includes Standard V2", () => {
    expect(ENHANCE_MODELS["Standard V2"]).toBeDefined();
    expect(ENHANCE_MODELS["Standard V2"].type).toBe("standard");
  });

  it("includes Wonder as generative", () => {
    expect(ENHANCE_MODELS["Wonder"]).toBeDefined();
    expect(ENHANCE_MODELS["Wonder"].type).toBe("generative");
  });
});

describe("isGenerativeEnhanceModel", () => {
  it("returns true for generative models", () => {
    expect(isGenerativeEnhanceModel("Wonder")).toBe(true);
    expect(isGenerativeEnhanceModel("Redefine")).toBe(true);
    expect(isGenerativeEnhanceModel("Recovery V2")).toBe(true);
    expect(isGenerativeEnhanceModel("Standard MAX")).toBe(true);
    expect(isGenerativeEnhanceModel("Bloom")).toBe(true);
  });

  it("returns false for standard models", () => {
    expect(isGenerativeEnhanceModel("Standard V2")).toBe(false);
    expect(isGenerativeEnhanceModel("CGI")).toBe(false);
    expect(isGenerativeEnhanceModel("Text Refine")).toBe(false);
  });
});

describe("FOUR_K_WIDTH", () => {
  it("is 3840", () => {
    expect(FOUR_K_WIDTH).toBe(3840);
  });
});

describe("autoSelectModel", () => {
  it("picks Wonder for HD (1920px)", () => {
    expect(autoSelectModel(1920).model).toBe("Wonder");
  });

  it("picks Standard V2 at exactly 3840px", () => {
    expect(autoSelectModel(3840).model).toBe("Standard V2");
  });

  it("enables face enhancement for 4K+", () => {
    expect(autoSelectModel(3840).faceEnhancement).toBe(true);
  });

  it("disables face enhancement for sub-4K", () => {
    expect(autoSelectModel(1920).faceEnhancement).toBe(false);
  });
});
