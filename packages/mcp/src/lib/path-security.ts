/**
 * Path security — validates file paths.
 *
 * - Reads: any path except sensitive dirs (local user has full access)
 * - Writes: CWD + temp + TOPAZ_ALLOWED_DIRS
 * - Always blocks sensitive paths (/etc, ~/.ssh, etc.)
 * - Blocks symlinks that escape allowed directories (writes only)
 */
import * as path from "node:path";
import * as fs from "node:fs";
import * as os from "node:os";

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
    const parentDir = path.dirname(p);
    try {
      const realParent = fs.realpathSync(parentDir);
      return path.join(realParent, path.basename(p));
    } catch {
      return p;
    }
  }
}

/**
 * Walk every component of a path checking for symlinks that escape allowed dirs.
 * Returns true if any symlink component resolves outside allowed directories.
 */
function hasSymlinkEscape(filePath: string): boolean {
  const allowed = getWriteAllowedDirs();
  const parts = filePath.split(path.sep);
  let current = parts[0] === "" ? path.sep : parts[0];

  for (let i = parts[0] === "" ? 1 : 1; i < parts.length; i++) {
    current = path.join(current, parts[i]);
    try {
      const stat = fs.lstatSync(current);
      if (stat.isSymbolicLink()) {
        const target = fs.realpathSync(current);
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
      break;
    }
  }
  return false;
}

/** Directories where writes are allowed: CWD + temp + TOPAZ_ALLOWED_DIRS */
function getWriteAllowedDirs(): string[] {
  const cwd = path.resolve(process.cwd());
  const cwdReal = resolveReal(cwd);
  const tmpDir = path.resolve(os.tmpdir());
  const tmpDirReal = resolveReal(tmpDir);

  const dirs = [cwd, tmpDir];
  if (cwdReal !== cwd) dirs.push(cwdReal);
  if (tmpDirReal !== tmpDir) dirs.push(tmpDirReal);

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

  return dirs;
}

function isWithinWriteAllowedDirs(realPath: string): boolean {
  const allowed = getWriteAllowedDirs();
  return allowed.some(
    (dir) => realPath === dir || realPath.startsWith(dir + path.sep),
  );
}

/**
 * Translate sandbox paths from Claude Cowork's Linux VM to the real
 * macOS filesystem. Cowork mounts the user's folder at
 * /sessions/<id>/mnt/<folder>/ which maps to ~/<folder>/ on the host.
 */
export function translateSandboxPath(inputPath: string): string {
  // Match /sessions/<anything>/mnt/<rest>
  const match = inputPath.match(/^\/sessions\/[^/]+\/mnt\/(.+)$/);
  if (match) {
    const home = os.homedir();
    return path.join(home, match[1]);
  }
  return inputPath;
}

/**
 * Validate a file path for reading. Returns the resolved absolute path.
 * Translates sandbox paths from Claude Cowork and allows reading from
 * anywhere except sensitive directories.
 */
export function validateReadPath(inputPath: string): string {
  const translated = translateSandboxPath(inputPath);
  const resolved = path.resolve(translated);
  const realPath = resolveRealSafe(resolved);

  if (isSensitivePath(resolved) || isSensitivePath(realPath)) {
    throw new Error("Access denied: path is in a restricted location");
  }

  return resolved;
}

/**
 * Validate a file path for writing. Returns the resolved absolute path.
 * Translates sandbox paths and restricts writes to CWD + temp + TOPAZ_ALLOWED_DIRS.
 */
export function validateWritePath(inputPath: string): string {
  const translated = translateSandboxPath(inputPath);
  const resolved = path.resolve(translated);
  const realPath = resolveRealSafe(resolved);

  if (isSensitivePath(resolved) || isSensitivePath(realPath)) {
    throw new Error("Access denied: path is in a restricted location");
  }

  if (!isWithinWriteAllowedDirs(realPath)) {
    throw new Error("Access denied: path is outside allowed directories");
  }

  if (hasSymlinkEscape(resolved)) {
    throw new Error(
      "Access denied: path contains a symlink that escapes allowed directories",
    );
  }

  return resolved;
}
