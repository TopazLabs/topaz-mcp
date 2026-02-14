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
  it("has 8 models total", () => {
    expect(Object.keys(ENHANCE_MODELS)).toHaveLength(8);
  });

  it("includes Standard V2", () => {
    expect(ENHANCE_MODELS["Standard V2"]).toBeDefined();
    expect(ENHANCE_MODELS["Standard V2"].type).toBe("standard");
  });

  it("includes Wonder 2 as generative", () => {
    expect(ENHANCE_MODELS["Wonder 2"]).toBeDefined();
    expect(ENHANCE_MODELS["Wonder 2"].type).toBe("generative");
  });
});

describe("isGenerativeEnhanceModel", () => {
  it("returns true for generative models", () => {
    expect(isGenerativeEnhanceModel("Redefine")).toBe(true);
    expect(isGenerativeEnhanceModel("Recover 3")).toBe(true);
    expect(isGenerativeEnhanceModel("Standard MAX")).toBe(true);
    expect(isGenerativeEnhanceModel("Wonder 2")).toBe(true);
  });

  it("returns false for standard models", () => {
    expect(isGenerativeEnhanceModel("Standard V2")).toBe(false);
    expect(isGenerativeEnhanceModel("CGI")).toBe(false);
  });
});

describe("DEFAULT_TARGET_WIDTH", () => {
  it("is 2048", () => {
    expect(DEFAULT_TARGET_WIDTH).toBe(2048);
  });
});

describe("autoSelectModel", () => {
  it("selects Standard V2", () => {
    expect(autoSelectModel().model).toBe("Standard V2");
  });

  it("enables face enhancement", () => {
    expect(autoSelectModel().faceEnhancement).toBe(true);
  });
});
