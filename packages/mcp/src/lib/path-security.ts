/**
 * Path security — validates file paths against allowed directories.
 *
 * - stdio mode (reads): any path except sensitive dirs (local user has full access)
 * - stdio mode (writes): CWD + temp + TOPAZ_ALLOWED_DIRS
 * - http mode: temp only (no filesystem access)
 * - Always blocks sensitive paths (/etc, ~/.ssh, etc.)
 * - Blocks symlinks that escape allowed directories (writes only)
 */
import * as path from "node:path";
import * as fs from "node:fs";
import * as os from "node:os";

export type TransportMode = "stdio" | "http";

export interface PathSecurityConfig {
  mode: TransportMode;
  allowedDirs?: string[];
}

let config: PathSecurityConfig = { mode: "stdio" };

/** Sensitive directory prefixes that should never be accessed */
const SENSITIVE_PREFIXES = [
  "/etc/",
  "/private/etc/",
  "/root/",
  "/proc/",
  "/sys/",
  "/dev/",
  "/var/run/",
  "/private/var/run/",
];

function getSensitivePrefixes(): string[] {
  const home = os.homedir();
  return [
    ...SENSITIVE_PREFIXES,
    path.join(home, ".ssh") + "/",
    path.join(home, ".gnupg") + "/",
    path.join(home, ".aws") + "/",
  ];
}

function isSensitivePath(p: string): boolean {
  const withTrailing = p.endsWith("/") ? p : p + "/";
  const prefixes = getSensitivePrefixes();
  for (const prefix of prefixes) {
    if (withTrailing.startsWith(prefix) || p === prefix.slice(0, -1)) {
      return true;
    }
  }
  return false;
}

function resolveReal(p: string): string {
  try {
    return fs.realpathSync(p);
  } catch {
    return p;
  }
}

/**
 * Resolve a path safely, handling the case where the file doesn't exist yet.
 * For non-existent files, resolves the parent directory (which must exist)
 * and joins the filename, so symlinks in parent dirs are caught.
 */
function resolveRealSafe(p: string): string {
  try {
    return fs.realpathSync(p);
  } catch {
    // File doesn't exist — resolve the parent directory instead
    const parentDir = path.dirname(p);
    try {
      const realParent = fs.realpathSync(parentDir);
      return path.join(realParent, path.basename(p));
    } catch {
      // Parent doesn't exist either — reject by returning the unresolved
      // path; the allowed-dir check below will handle it
      return p;
    }
  }
}

/**
 * Walk every component of a path checking for symlinks that escape allowed dirs.
 * Returns true if any symlink component resolves outside allowed directories.
 */
function hasSymlinkEscape(filePath: string): boolean {
  const allowed = getAllowedDirs();
  const parts = filePath.split(path.sep);
  let current = parts[0] === "" ? path.sep : parts[0];

  for (let i = parts[0] === "" ? 1 : 1; i < parts.length; i++) {
    current = path.join(current, parts[i]);
    try {
      const stat = fs.lstatSync(current);
      if (stat.isSymbolicLink()) {
        const target = fs.realpathSync(current);
        // A symlink is safe if:
        // 1. It resolves within an allowed directory, OR
        // 2. It resolves to an ancestor of an allowed directory
        //    (e.g. macOS /var → /private/var when allowed dir is /private/var/folders/.../T)
        //    The final resolved path is already verified by isWithinAllowedDirs().
        const isWithinAllowed = allowed.some(
          (dir) => target === dir || target.startsWith(dir + path.sep),
        );
        const isAncestorOfAllowed = allowed.some(
          (dir) => dir.startsWith(target + path.sep),
        );
        if (!isWithinAllowed && !isAncestorOfAllowed) {
          return true;
        }
      }
    } catch {
      // Component doesn't exist yet — stop walking (OK for write paths,
      // the parent-resolution check handles the rest)
      break;
    }
  }
  return false;
}

function getAllowedDirs(): string[] {
  const tmpDir = path.resolve(os.tmpdir());
  const tmpDirReal = resolveReal(tmpDir);

  if (config.mode === "http") {
    const dirs = [tmpDir];
    if (tmpDirReal !== tmpDir) dirs.push(tmpDirReal);
    return dirs;
  }

  // stdio mode: CWD + temp + configured dirs
  const cwd = path.resolve(process.cwd());
  const cwdReal = resolveReal(cwd);
  const dirs = [cwd, tmpDir];
  if (cwdReal !== cwd) dirs.push(cwdReal);
  if (tmpDirReal !== tmpDir) dirs.push(tmpDirReal);

  // Additional dirs from env
  const envDirs = process.env.TOPAZ_ALLOWED_DIRS;
  if (envDirs) {
    for (const d of envDirs.split(",")) {
      const trimmed = d.trim();
      if (trimmed) {
        const resolved = path.resolve(trimmed);
        dirs.push(resolved);
        const real = resolveReal(resolved);
        if (real !== resolved) dirs.push(real);
      }
    }
  }

  // Programmatic allowed dirs
  if (config.allowedDirs) {
    for (const d of config.allowedDirs) {
      const resolved = path.resolve(d);
      dirs.push(resolved);
      const real = resolveReal(resolved);
      if (real !== resolved) dirs.push(real);
    }
  }

  return dirs;
}

function isWithinAllowedDirs(realPath: string): boolean {
  const allowed = getAllowedDirs();
  return allowed.some(
    (dir) => realPath === dir || realPath.startsWith(dir + path.sep),
  );
}

function validatePathForRead(inputPath: string): string {
  const resolved = path.resolve(inputPath);

  // Resolve symlinks — file must exist for reads
  const realPath = resolveRealSafe(resolved);

  // Block sensitive paths (check both resolved and real paths —
  // on macOS, /etc → /private/etc so we need to catch both forms)
  if (isSensitivePath(resolved) || isSensitivePath(realPath)) {
    throw new Error("Access denied: path is in a restricted location");
  }

  // In stdio mode, allow reads from anywhere except sensitive dirs.
  // The user is running locally and should be able to read their own files.
  if (config.mode === "stdio") {
    return resolved;
  }

  // HTTP mode: restrict to allowed directories only
  if (!isWithinAllowedDirs(realPath)) {
    throw new Error("Access denied: path is outside allowed directories");
  }

  // Walk path components to catch symlink escapes
  if (hasSymlinkEscape(resolved)) {
    throw new Error(
      "Access denied: path contains a symlink that escapes allowed directories",
    );
  }

  return resolved;
}

function validatePathForWrite(inputPath: string): string {
  const resolved = path.resolve(inputPath);

  // For writes, resolve via parent directory so symlinked parents are caught
  const realPath = resolveRealSafe(resolved);

  // Block sensitive paths (check both resolved and real paths —
  // on macOS, /etc → /private/etc so we need to catch both forms)
  if (isSensitivePath(resolved) || isSensitivePath(realPath)) {
    throw new Error("Access denied: path is in a restricted location");
  }

  // Check allowed directories using the real (symlink-resolved) path
  if (!isWithinAllowedDirs(realPath)) {
    throw new Error("Access denied: path is outside allowed directories");
  }

  // Walk path components to catch symlink escapes
  if (hasSymlinkEscape(resolved)) {
    throw new Error(
      "Access denied: path contains a symlink that escapes allowed directories",
    );
  }

  return resolved;
}

/**
 * Configure path security. Call once at startup before any tool handlers run.
 * Default: stdio mode (CWD + temp allowed).
 */
export function configurePathSecurity(options: PathSecurityConfig): void {
  config = { ...options };
}

/**
 * Validate a file path for reading. Returns the resolved absolute path.
 * Throws if the path is outside allowed directories or in a sensitive location.
 */
export function validateReadPath(inputPath: string): string {
  return validatePathForRead(inputPath);
}

/**
 * Validate a file path for writing. Returns the resolved absolute path.
 * Throws if the path is outside allowed directories or in a sensitive location.
 */
export function validateWritePath(inputPath: string): string {
  return validatePathForWrite(inputPath);
}
