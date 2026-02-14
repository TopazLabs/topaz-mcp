/**
 * Tests for the compare tool — input validation and viewer HTML generation.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { handleCompare } from "../packages/mcp/src/tools/compare.js";

afterEach(() => vi.restoreAllMocks());

describe("handleCompare", () => {
  it("returns error when before is missing", async () => {
    const result = await handleCompare({
      before: "",
      after: "/tmp/after.jpg",
    });
    expect(result.isError).toBe(true);
    const text = (result.content[0] as { type: string; text: string }).text;
    expect(text).toContain("required");
  });

  it("returns error when after is missing", async () => {
    const result = await handleCompare({
      before: "/tmp/before.jpg",
      after: "",
    });
    expect(result.isError).toBe(true);
    const text = (result.content[0] as { type: string; text: string }).text;
    expect(text).toContain("required");
  });
});
