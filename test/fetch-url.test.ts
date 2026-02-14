import { describe, it, expect } from "vitest";
import { validateUrl } from "../packages/mcp/src/lib/fetch-url.js";

describe("fetch-url", () => {
  // -----------------------------------------------------------------------
  // URL validation
  // -----------------------------------------------------------------------
  describe("validateUrl", () => {
    it("accepts valid https URLs", async () => {
      // Should not throw (DNS resolution may fail, but scheme/format is OK)
      // Use a known public IP to avoid DNS issues in CI
      await expect(
        validateUrl("https://1.1.1.1/test"),
      ).resolves.toBeUndefined();
    });

    it("accepts valid http URLs", async () => {
      await expect(
        validateUrl("http://1.1.1.1/test"),
      ).resolves.toBeUndefined();
    });

    it("rejects ftp:// scheme", async () => {
      await expect(validateUrl("ftp://example.com/file")).rejects.toThrow(
        /Invalid URL scheme/,
      );
    });

    it("rejects file:// scheme", async () => {
      await expect(validateUrl("file:///etc/passwd")).rejects.toThrow(
        /Invalid URL scheme/,
      );
    });

    it("rejects javascript: scheme", async () => {
      await expect(
        validateUrl("javascript:alert(1)"),
      ).rejects.toThrow(/Invalid URL/);
    });

    it("rejects data: URIs", async () => {
      await expect(
        validateUrl("data:text/plain;base64,SGVsbG8="),
      ).rejects.toThrow(/Invalid URL scheme/);
    });

    it("rejects completely invalid URLs", async () => {
      await expect(validateUrl("not a url")).rejects.toThrow(/Invalid URL/);
    });
  });

  // -----------------------------------------------------------------------
  // SSRF protection — private IPs
  // -----------------------------------------------------------------------
  describe("SSRF protection", () => {
    it("blocks localhost", async () => {
      await expect(
        validateUrl("http://localhost/admin"),
      ).rejects.toThrow(/private|internal/i);
    });

    it("blocks 127.0.0.1", async () => {
      await expect(
        validateUrl("http://127.0.0.1/admin"),
      ).rejects.toThrow(/private|internal/i);
    });

    it("blocks 10.x.x.x (private class A)", async () => {
      await expect(
        validateUrl("http://10.0.0.1/secret"),
      ).rejects.toThrow(/private|internal/i);
    });

    it("blocks 172.16.x.x (private class B)", async () => {
      await expect(
        validateUrl("http://172.16.0.1/secret"),
      ).rejects.toThrow(/private|internal/i);
    });

    it("blocks 192.168.x.x (private class C)", async () => {
      await expect(
        validateUrl("http://192.168.1.1/router"),
      ).rejects.toThrow(/private|internal/i);
    });

    it("blocks 169.254.x.x (link-local / cloud metadata)", async () => {
      await expect(
        validateUrl("http://169.254.169.254/latest/meta-data/"),
      ).rejects.toThrow(/private|internal/i);
    });

    it("blocks ::1 (IPv6 loopback)", async () => {
      await expect(
        validateUrl("http://[::1]/admin"),
      ).rejects.toThrow(/private|internal|Could not resolve/i);
    });

    it("blocks .local domains", async () => {
      await expect(
        validateUrl("http://myserver.local/api"),
      ).rejects.toThrow(/private|internal/i);
    });

    it("blocks .internal domains", async () => {
      await expect(
        validateUrl("http://db.internal/query"),
      ).rejects.toThrow(/private|internal/i);
    });

    it("blocks 0.0.0.0", async () => {
      await expect(
        validateUrl("http://0.0.0.0/"),
      ).rejects.toThrow(/private|internal/i);
    });
  });
});
