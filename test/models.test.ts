/**
 * Tests for model definitions and routing logic.
 */
import { describe, it, expect } from "vitest";
import {
  ENHANCE_MODELS,
  isGenerativeEnhanceModel,
  autoSelectModel,
  DEFAULT_TARGET_WIDTH,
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

describe("DEFAULT_TARGET_WIDTH", () => {
  it("is 2048", () => {
    expect(DEFAULT_TARGET_WIDTH).toBe(2048);
  });
});

describe("autoSelectModel", () => {
  it("picks Wonder for small images (640px)", () => {
    expect(autoSelectModel(640).model).toBe("Wonder");
  });

  it("picks Standard V2 at exactly 2048px", () => {
    expect(autoSelectModel(2048).model).toBe("Standard V2");
  });

  it("enables face enhancement for 2K+", () => {
    expect(autoSelectModel(2048).faceEnhancement).toBe(true);
  });

  it("disables face enhancement for sub-2K", () => {
    expect(autoSelectModel(1920).faceEnhancement).toBe(false);
  });
});
