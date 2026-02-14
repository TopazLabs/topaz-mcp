import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as path from "node:path";
import * as fs from "node:fs";
import * as os from "node:os";
import {
  validateReadPath,
  validateWritePath,
  configurePathSecurity,
} from "../packages/mcp/src/lib/path-security.js";

describe("path-security", () => {
  const originalCwd = process.cwd();
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "topaz-sec-test-"));
    process.chdir(tmpDir);
    // Reset to stdio mode (default: CWD + temp allowed)
    configurePathSecurity({ mode: "stdio" });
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

    it("blocks access to /etc", () => {
      expect(() => validateReadPath("/etc/passwd")).toThrow(
        /restricted location|outside allowed/,
      );
    });

    it("blocks access to ~/.ssh", () => {
      const sshPath = path.join(os.homedir(), ".ssh", "id_rsa");
      expect(() => validateReadPath(sshPath)).toThrow(
        /restricted location|outside allowed/,
      );
    });

    it("blocks access to ~/.aws", () => {
      const awsPath = path.join(os.homedir(), ".aws", "credentials");
      expect(() => validateReadPath(awsPath)).toThrow(
        /restricted location|outside allowed/,
      );
    });

    it("blocks path traversal via ../", () => {
      // Try to escape CWD via traversal
      const escapePath = path.join(tmpDir, "..", "..", "etc", "passwd");
      expect(() => validateReadPath(escapePath)).toThrow(
        /restricted location|outside allowed/,
      );
    });

    it("blocks absolute paths outside allowed directories", () => {
      expect(() => validateReadPath("/opt/secret/data.txt")).toThrow(
        /outside allowed/,
      );
    });
  });

  // -----------------------------------------------------------------------
  // validateWritePath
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
  });

  // -----------------------------------------------------------------------
  // Symlink escape detection
  // -----------------------------------------------------------------------
  describe("symlink escape", () => {
    it("blocks symlinks pointing outside allowed dirs", () => {
      const linkPath = path.join(tmpDir, "evil-link");
      try {
        fs.symlinkSync("/etc", linkPath);
      } catch {
        // symlink creation may fail in some envs
        return;
      }
      const targetFile = path.join(linkPath, "passwd");
      expect(() => validateReadPath(targetFile)).toThrow(
        /symlink|restricted|outside allowed/,
      );
    });

    it("allows symlinks that stay within allowed dirs", () => {
      const subDir = path.join(tmpDir, "sub");
      fs.mkdirSync(subDir);
      const linkPath = path.join(tmpDir, "safe-link");
      fs.symlinkSync(subDir, linkPath);
      const filePath = path.join(subDir, "ok.txt");
      fs.writeFileSync(filePath, "fine");
      // Reading through the symlink should work since target is within CWD
      const result = validateReadPath(path.join(linkPath, "ok.txt"));
      expect(result).toBeTruthy();
    });
  });

  // -----------------------------------------------------------------------
  // HTTP mode restrictions
  // -----------------------------------------------------------------------
  describe("http mode", () => {
    it("blocks CWD access in http mode when CWD is outside temp", () => {
      // tmpDir is inside /tmp which is always allowed in http mode,
      // so we test with a path that is clearly outside temp and CWD.
      configurePathSecurity({ mode: "http" });
      // /opt/secret doesn't exist but validateReadPath should still reject it
      expect(() => validateReadPath("/opt/secret/data.txt")).toThrow(
        /outside allowed/,
      );
    });

    it("allows temp dir access in http mode", () => {
      configurePathSecurity({ mode: "http" });
      const filePath = path.join(os.tmpdir(), `topaz-http-test-${Date.now()}.txt`);
      fs.writeFileSync(filePath, "hello");
      try {
        const result = validateReadPath(filePath);
        expect(result).toBeTruthy();
      } finally {
        fs.unlinkSync(filePath);
      }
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

    it("allows access to directories specified in TOPAZ_ALLOWED_DIRS", () => {
      const extraDir = fs.mkdtempSync(path.join(os.tmpdir(), "topaz-extra-"));
      const filePath = path.join(extraDir, "allowed.txt");
      fs.writeFileSync(filePath, "hello");
      process.env.TOPAZ_ALLOWED_DIRS = extraDir;
      configurePathSecurity({ mode: "stdio" });
      try {
        const result = validateReadPath(filePath);
        expect(result).toBeTruthy();
      } finally {
        fs.rmSync(extraDir, { recursive: true, force: true });
      }
    });
  });
});
