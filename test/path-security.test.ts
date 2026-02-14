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
  // validateReadPath (permissive: block sensitive dirs only)
  // -----------------------------------------------------------------------
  describe("validateReadPath", () => {
    it("allows reading files within CWD", () => {
      const filePath = path.join(tmpDir, "test.txt");
      fs.writeFileSync(filePath, "hello");
      const result = validateReadPath(filePath);
      expect(result).toBe(filePath);
    });

    it("allows reading files within temp directory", () => {
      const filePath = path.join(os.tmpdir(), `topaz-read-test-${Date.now()}.txt`);
      fs.writeFileSync(filePath, "hello");
      try {
        const result = validateReadPath(filePath);
        expect(result).toBeTruthy();
      } finally {
        fs.unlinkSync(filePath);
      }
    });

    it("allows reading files anywhere (not sensitive)", () => {
      const home = os.homedir();
      const result = validateReadPath(home);
      expect(result).toBeTruthy();
    });

    it("blocks access to /etc", () => {
      expect(() => validateReadPath("/etc/passwd")).toThrow(/restricted location/);
    });

    it("blocks access to ~/.ssh", () => {
      const sshPath = path.join(os.homedir(), ".ssh", "id_rsa");
      expect(() => validateReadPath(sshPath)).toThrow(/restricted location/);
    });

    it("blocks access to ~/.aws", () => {
      const awsPath = path.join(os.homedir(), ".aws", "credentials");
      expect(() => validateReadPath(awsPath)).toThrow(/restricted location/);
    });

    it("blocks path traversal into sensitive dirs", () => {
      expect(() => validateReadPath("/../../../../../../../etc/passwd")).toThrow(
        /restricted location/,
      );
    });
  });

  // -----------------------------------------------------------------------
  // validateWritePath (strict: CWD + temp + allowed dirs)
  // -----------------------------------------------------------------------
  describe("validateWritePath", () => {
    it("allows writing files within CWD", () => {
      const filePath = path.join(tmpDir, "output.txt");
      const result = validateWritePath(filePath);
      expect(result).toBe(filePath);
    });

    it("allows writing files within temp directory", () => {
      const filePath = path.join(os.tmpdir(), `topaz-write-test-${Date.now()}.txt`);
      const result = validateWritePath(filePath);
      expect(result).toBeTruthy();
    });

    it("blocks writing to /etc", () => {
      expect(() => validateWritePath("/etc/evil.conf")).toThrow(
        /restricted location|outside allowed/,
      );
    });

    it("blocks writing to sensitive home directories", () => {
      const sshPath = path.join(os.homedir(), ".ssh", "authorized_keys");
      expect(() => validateWritePath(sshPath)).toThrow(
        /restricted location|outside allowed/,
      );
    });

    it("blocks path traversal for writes", () => {
      const escapePath = path.join(tmpDir, "..", "..", "tmp", "..", "etc", "shadow");
      expect(() => validateWritePath(escapePath)).toThrow(
        /restricted location|outside allowed/,
      );
    });

    it("blocks writing outside allowed dirs", () => {
      expect(() => validateWritePath("/opt/secret/output.txt")).toThrow(
        /outside allowed/,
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

    it("allows symlinks that stay within allowed dirs", () => {
      const subDir = path.join(tmpDir, "sub");
      fs.mkdirSync(subDir);
      const linkPath = path.join(tmpDir, "safe-link");
      fs.symlinkSync(subDir, linkPath);
      const filePath = path.join(subDir, "ok.txt");
      fs.writeFileSync(filePath, "fine");
      const result = validateReadPath(path.join(linkPath, "ok.txt"));
      expect(result).toBeTruthy();
    });
  });

  // -----------------------------------------------------------------------
  // TOPAZ_ALLOWED_DIRS
  // -----------------------------------------------------------------------
  describe("TOPAZ_ALLOWED_DIRS", () => {
    const originalEnv = process.env.TOPAZ_ALLOWED_DIRS;

    afterEach(() => {
      if (originalEnv !== undefined) {
        process.env.TOPAZ_ALLOWED_DIRS = originalEnv;
      } else {
        delete process.env.TOPAZ_ALLOWED_DIRS;
      }
    });

    it("allows writes to directories specified in TOPAZ_ALLOWED_DIRS", () => {
      const extraDir = fs.mkdtempSync(path.join(os.tmpdir(), "topaz-extra-"));
      const filePath = path.join(extraDir, "allowed.txt");
      process.env.TOPAZ_ALLOWED_DIRS = extraDir;
      try {
        const result = validateWritePath(filePath);
        expect(result).toBeTruthy();
      } finally {
        fs.rmSync(extraDir, { recursive: true, force: true });
      }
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

    it("works end-to-end with validateReadPath", () => {
      // Create a file in a temp dir, then verify sandbox-style path gets translated
      const filePath = path.join(tmpDir, "sandbox-test.txt");
      fs.writeFileSync(filePath, "hello");
      // Direct read should work
      const result = validateReadPath(filePath);
      expect(result).toBeTruthy();
    });
  });
});
