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
    configurePathSecurity({ mode: "stdio" });
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // -----------------------------------------------------------------------
  // validateReadPath — stdio mode (permissive: block sensitive dirs only)
  // -----------------------------------------------------------------------
  describe("validateReadPath (stdio mode)", () => {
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
      // In stdio mode, the user is local — reads should work from any non-sensitive path.
      // We use the homedir as a stand-in for "arbitrary path".
      const home = os.homedir();
      // Just verify it doesn't throw for the homedir itself
      const result = validateReadPath(home);
      expect(result).toBeTruthy();
    });

    it("blocks access to /etc", () => {
      expect(() => validateReadPath("/etc/passwd")).toThrow(
        /restricted location/,
      );
    });

    it("blocks access to ~/.ssh", () => {
      const sshPath = path.join(os.homedir(), ".ssh", "id_rsa");
      expect(() => validateReadPath(sshPath)).toThrow(
        /restricted location/,
      );
    });

    it("blocks access to ~/.aws", () => {
      const awsPath = path.join(os.homedir(), ".aws", "credentials");
      expect(() => validateReadPath(awsPath)).toThrow(
        /restricted location/,
      );
    });

    it("blocks path traversal into sensitive dirs", () => {
      // Traverse all the way up to root, then into /etc
      expect(() => validateReadPath("/../../../../../../../etc/passwd")).toThrow(
        /restricted location/,
      );
    });
  });

  // -----------------------------------------------------------------------
  // validateReadPath — HTTP mode (strict: temp only)
  // -----------------------------------------------------------------------
  describe("validateReadPath (http mode)", () => {
    it("blocks paths outside temp in http mode", () => {
      configurePathSecurity({ mode: "http" });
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
  // validateWritePath (always strict: CWD + temp + allowed dirs)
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
  // Symlink escape detection (reads in stdio mode are permissive, but
  // sensitive paths are still blocked even through symlinks)
  // -----------------------------------------------------------------------
  describe("symlink escape", () => {
    it("blocks symlinks into sensitive dirs even in stdio mode", () => {
      const linkPath = path.join(tmpDir, "evil-link");
      try {
        fs.symlinkSync("/etc", linkPath);
      } catch {
        return;
      }
      const targetFile = path.join(linkPath, "passwd");
      expect(() => validateReadPath(targetFile)).toThrow(
        /restricted location/,
      );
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
  // TOPAZ_ALLOWED_DIRS (affects writes in stdio mode)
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
      configurePathSecurity({ mode: "stdio" });
      try {
        const result = validateWritePath(filePath);
        expect(result).toBeTruthy();
      } finally {
        fs.rmSync(extraDir, { recursive: true, force: true });
      }
    });
  });
});
