/**
 * Path security — validates file paths.
 *
 * - Blocks sensitive paths (/etc, ~/.ssh, ~/.aws, etc.)
 * - Expands ~ to home directory
 * - Translates Claude Cowork sandbox paths to real macOS paths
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

/** Expand ~ to the user's home directory */
function expandTilde(p: string): string {
  if (p === "~") return os.homedir();
  if (p.startsWith("~/")) return path.join(os.homedir(), p.slice(2));
  return p;
}

/**
 * Translate sandbox paths from Claude Cowork's Linux VM to the real
 * macOS filesystem. Cowork mounts the user's folder at
 * /sessions/<id>/mnt/<folder>/ which maps to ~/<folder>/ on the host.
 */
export function translateSandboxPath(inputPath: string): string {
  const match = inputPath.match(/^\/sessions\/[^/]+\/mnt\/(.+)$/);
  if (match) {
    return path.join(os.homedir(), match[1]);
  }
  return inputPath;
}

/** Normalize a user-provided path: expand ~, translate sandbox paths */
function normalizePath(inputPath: string): string {
  return translateSandboxPath(expandTilde(inputPath));
}

/**
 * Validate a path and return the resolved absolute path.
 * Expands ~, translates sandbox paths, blocks sensitive directories.
 */
function validatePath(inputPath: string): string {
  const normalized = normalizePath(inputPath);
  const resolved = path.resolve(normalized);
  const realPath = resolveRealSafe(resolved);

  if (isSensitivePath(resolved) || isSensitivePath(realPath)) {
    throw new Error("Access denied: path is in a restricted location");
  }

  return resolved;
}

/** Validate a file path for reading. */
export function validateReadPath(inputPath: string): string {
  return validatePath(inputPath);
}

/** Validate a file path for writing. */
export function validateWritePath(inputPath: string): string {
  return validatePath(inputPath);
}
