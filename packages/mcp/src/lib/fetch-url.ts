/**
 * Secure URL fetching with SSRF protection.
 *
 * - Only allows http:// and https:// schemes
 * - Resolves DNS before connecting and blocks private/internal IPs
 * - Enforces response size limits
 * - Adds request timeout
 * - Re-checks each redirect destination
 */
import * as https from "node:https";
import * as http from "node:http";
import * as net from "node:net";
import { lookup } from "node:dns/promises";

const DEFAULT_MAX_BYTES = 100 * 1024 * 1024; // 100 MB
const DEFAULT_TIMEOUT_MS = 120_000; // 2 minutes
const MAX_REDIRECTS = 5;

// ---------------------------------------------------------------------------
// Private IP detection
// ---------------------------------------------------------------------------

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4) return false;
  // 10.0.0.0/8
  if (parts[0] === 10) return true;
  // 172.16.0.0/12
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  // 192.168.0.0/16
  if (parts[0] === 192 && parts[1] === 168) return true;
  // 127.0.0.0/8 (loopback)
  if (parts[0] === 127) return true;
  // 169.254.0.0/16 (link-local)
  if (parts[0] === 169 && parts[1] === 254) return true;
  // 0.0.0.0/8
  if (parts[0] === 0) return true;
  return false;
}

function isPrivateIPv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  // ::1 loopback
  if (lower === "::1") return true;
  // :: unspecified
  if (lower === "::") return true;
  // fc00::/7 (unique local) — starts with fc or fd
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
  // fe80::/10 (link-local)
  if (lower.startsWith("fe80")) return true;
  return false;
}

function isPrivateIP(address: string): boolean {
  // IPv4-mapped IPv6 (e.g., ::ffff:127.0.0.1)
  if (address.startsWith("::ffff:")) {
    const ipv4Part = address.slice(7);
    if (net.isIPv4(ipv4Part)) return isPrivateIPv4(ipv4Part);
  }
  if (net.isIPv4(address)) return isPrivateIPv4(address);
  if (net.isIPv6(address)) return isPrivateIPv6(address);
  return false;
}

// ---------------------------------------------------------------------------
// DNS + SSRF validation
// ---------------------------------------------------------------------------

export async function validateUrl(url: string): Promise<void> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Invalid URL: ${url}`);
  }

  // Only allow http/https
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      `Invalid URL scheme: ${parsed.protocol} (only http: and https: allowed)`,
    );
  }

  const hostname = parsed.hostname;

  // Block obvious private hostnames
  if (
    hostname === "localhost" ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("URL points to private/internal network");
  }

  // If it's a raw IP, check directly
  if (net.isIP(hostname)) {
    if (isPrivateIP(hostname)) {
      throw new Error("URL points to private/internal network");
    }
    return;
  }

  // Resolve DNS and check all addresses
  try {
    const results = await lookup(hostname, { all: true });
    for (const { address } of results) {
      if (isPrivateIP(address)) {
        throw new Error("URL resolves to private/internal network address");
      }
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("private/internal")) throw e;
    throw new Error(`Could not resolve hostname: ${hostname}`);
  }
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export interface FetchUrlOptions {
  /** Max response size in bytes (default: 100 MB) */
  maxBytes?: number;
  /** Request timeout in ms (default: 30 000) */
  timeoutMs?: number;
}

/**
 * Resolve DNS for a hostname and return a validated (non-private) IP address.
 * Throws if the hostname resolves to a private/internal IP.
 */
async function resolveAndValidate(
  hostname: string,
): Promise<string | undefined> {
  // Raw IPs don't need DNS resolution
  if (net.isIP(hostname)) {
    if (isPrivateIP(hostname)) {
      throw new Error("URL points to private/internal network");
    }
    return undefined; // Caller should use hostname as-is
  }

  const results = await lookup(hostname, { all: true });
  for (const { address } of results) {
    if (isPrivateIP(address)) {
      throw new Error("URL resolves to private/internal network address");
    }
  }
  // Return the first valid address to pin the connection to
  return results[0]?.address;
}

/**
 * Fetch a URL with SSRF protection, size limits, timeout, and redirect safety.
 * Connects directly to the resolved IP to prevent DNS rebinding (TOCTOU) attacks.
 */
export async function fetchUrl(
  url: string,
  options: FetchUrlOptions = {},
  _redirectCount = 0,
): Promise<Buffer> {
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (_redirectCount >= MAX_REDIRECTS) {
    throw new Error("Too many redirects (max 5)");
  }

  // Validate before every request (including redirects)
  await validateUrl(url);

  const parsed = new URL(url);
  const mod = parsed.protocol === "https:" ? https : http;

  // Resolve DNS and pin the IP to prevent TOCTOU / DNS rebinding attacks
  const resolvedIP = await resolveAndValidate(parsed.hostname);

  // Build request options that connect to the pinned IP but preserve the
  // original hostname for Host header and TLS SNI.
  const port = parsed.port
    ? Number(parsed.port)
    : parsed.protocol === "https:"
      ? 443
      : 80;

  const reqOptions: http.RequestOptions = {
    method: "GET",
    host: resolvedIP ?? parsed.hostname, // Connect to the pinned IP
    port,
    path: parsed.pathname + parsed.search,
    headers: {
      Host: parsed.host, // Include port if non-default
    },
    // For HTTPS: set servername for correct SNI
    ...(parsed.protocol === "https:" && resolvedIP
      ? { servername: parsed.hostname }
      : {}),
  };

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      req.destroy();
      reject(new Error(`Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const req = mod.request(reqOptions, (res) => {
      // Redirect handling — re-validate the destination
      if (
        res.statusCode &&
        res.statusCode >= 300 &&
        res.statusCode < 400 &&
        res.headers.location
      ) {
        clearTimeout(timer);
        res.resume();
        const redirectUrl = new URL(
          res.headers.location,
          url,
        ).toString();
        fetchUrl(redirectUrl, options, _redirectCount + 1).then(
          resolve,
          reject,
        );
        return;
      }

      if (res.statusCode && (res.statusCode < 200 || res.statusCode >= 300)) {
        clearTimeout(timer);
        reject(new Error(`HTTP error ${res.statusCode} fetching ${url}`));
        res.resume();
        return;
      }

      const chunks: Buffer[] = [];
      let totalSize = 0;

      res.on("data", (chunk: Buffer) => {
        totalSize += chunk.length;
        if (totalSize > maxBytes) {
          clearTimeout(timer);
          res.destroy();
          reject(
            new Error(
              `Response too large (exceeds ${Math.round(maxBytes / (1024 * 1024))}MB limit)`,
            ),
          );
          return;
        }
        chunks.push(chunk);
      });

      res.on("end", () => {
        clearTimeout(timer);
        resolve(Buffer.concat(chunks));
      });

      res.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });

    req.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });

    req.end();
  });
}

/**
 * Load an image from a URL or local path.
 * URLs go through SSRF-safe fetchUrl; paths are validated by the caller.
 */
export async function loadImage(
  source: string,
  options?: FetchUrlOptions,
): Promise<Buffer> {
  if (source.startsWith("http://") || source.startsWith("https://")) {
    return fetchUrl(source, options);
  }
  // For local paths, the caller must validate with validateReadPath first
  const fs = await import("node:fs");
  const pathMod = await import("node:path");
  return fs.promises.readFile(pathMod.resolve(source));
}
