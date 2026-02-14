import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as path from "node:path";
import * as fs from "node:fs";
import * as os from "node:os";
import {
  validateReadPath,
  validateWritePath,
  translateSandboxPath,
} from "../packages/mcp/src/lib/path-security.js";

describe("path-security", () => {
  const originalCwd = process.cwd();
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "topaz-sec-test-"));
    process.chdir(tmpDir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // -----------------------------------------------------------------------
  // validateReadPath
  // -----------------------------------------------------------------------
  describe("validateReadPath", () => {
    it("allows reading files within CWD", () => {
      const filePath = path.join(tmpDir, "test.txt");
      fs.writeFileSync(filePath, "hello");
      expect(validateReadPath(filePath)).toBe(filePath);
    });

    it("allows reading files anywhere (not sensitive)", () => {
      expect(validateReadPath(os.homedir())).toBeTruthy();
    });

    it("expands tilde to home directory", () => {
      const result = validateReadPath("~/Desktop");
      expect(result).toBe(path.join(os.homedir(), "Desktop"));
    });

    it("blocks access to /etc", () => {
      expect(() => validateReadPath("/etc/passwd")).toThrow(/restricted location/);
    });

    it("blocks access to ~/.ssh", () => {
      expect(() => validateReadPath("~/.ssh/id_rsa")).toThrow(/restricted location/);
    });

    it("blocks access to ~/.aws", () => {
      expect(() => validateReadPath("~/.aws/credentials")).toThrow(/restricted location/);
    });

    it("blocks path traversal into sensitive dirs", () => {
      expect(() => validateReadPath("/../../../../../../../etc/passwd")).toThrow(
        /restricted location/,
      );
    });
  });

  // -----------------------------------------------------------------------
  // validateWritePath
  // -----------------------------------------------------------------------
  describe("validateWritePath", () => {
    it("allows writing files within CWD", () => {
      expect(validateWritePath(path.join(tmpDir, "output.txt"))).toBe(
        path.join(tmpDir, "output.txt"),
      );
    });

    it("allows writing files anywhere (not sensitive)", () => {
      const filePath = path.join(os.homedir(), "Desktop", "test-output.txt");
      expect(validateWritePath(filePath)).toBeTruthy();
    });

    it("blocks writing to /etc", () => {
      expect(() => validateWritePath("/etc/evil.conf")).toThrow(/restricted location/);
    });

    it("blocks writing to sensitive home directories", () => {
      expect(() => validateWritePath("~/.ssh/authorized_keys")).toThrow(
        /restricted location/,
      );
    });
  });

  // -----------------------------------------------------------------------
  // Symlink escape detection
  // -----------------------------------------------------------------------
  describe("symlink escape", () => {
    it("blocks symlinks into sensitive dirs", () => {
      const linkPath = path.join(tmpDir, "evil-link");
      try {
        fs.symlinkSync("/etc", linkPath);
      } catch {
        return;
      }
      const targetFile = path.join(linkPath, "passwd");
      expect(() => validateReadPath(targetFile)).toThrow(/restricted location/);
    });

    it("allows symlinks to non-sensitive dirs", () => {
      const subDir = path.join(tmpDir, "sub");
      fs.mkdirSync(subDir);
      const linkPath = path.join(tmpDir, "safe-link");
      fs.symlinkSync(subDir, linkPath);
      const filePath = path.join(subDir, "ok.txt");
      fs.writeFileSync(filePath, "fine");
      expect(validateReadPath(path.join(linkPath, "ok.txt"))).toBeTruthy();
    });
  });

  // -----------------------------------------------------------------------
  // Sandbox path translation (Claude Cowork)
  // -----------------------------------------------------------------------
  describe("translateSandboxPath", () => {
    const home = os.homedir();

    it("translates Cowork sandbox paths to real paths", () => {
      const sandboxPath = "/sessions/adoring-confident-franklin/mnt/Desktop/photo.jpg";
      expect(translateSandboxPath(sandboxPath)).toBe(path.join(home, "Desktop/photo.jpg"));
    });

    it("handles nested sandbox paths", () => {
      const sandboxPath = "/sessions/abc-def-ghi/mnt/Documents/projects/file.png";
      expect(translateSandboxPath(sandboxPath)).toBe(path.join(home, "Documents/projects/file.png"));
    });

    it("leaves normal paths unchanged", () => {
      expect(translateSandboxPath("/Users/ericyang/Desktop/photo.jpg"))
        .toBe("/Users/ericyang/Desktop/photo.jpg");
    });

    it("leaves relative paths unchanged", () => {
      expect(translateSandboxPath("photo.jpg")).toBe("photo.jpg");
    });
  });
});
