import * as fs from "node:fs";
import * as path from "node:path";
import { validateReadPath, validateWritePath } from "../lib/path-security.js";
import type {
  EnhanceRequest,
  SubmitResponse,
  StatusResponse,
  DownloadResponse,
} from "./types.js";
import { isGenerativeEnhanceModel } from "./models.js";

const BASE_URL = "https://api.topazlabs.com/image/v1";
const DEFAULT_POLL_INTERVAL_MS = 2000;
const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000;
const USER_AGENT = "@topazlabs/mcp";

export interface TopazClientOptions {
  apiKey: string;
  baseUrl?: string;
  pollIntervalMs?: number;
  timeoutMs?: number;
}

export class TopazClient {
  private apiKey: string;
  private baseUrl: string;
  private pollIntervalMs: number;
  private timeoutMs: number;

  constructor(options: TopazClientOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  private headers(): Record<string, string> {
    return { "X-API-Key": this.apiKey, "User-Agent": USER_AGENT };
  }

  private buildFormData(
    params: Record<string, unknown>,
    imageBuffer?: Buffer,
    imageFilename?: string,
  ): FormData {
    const form = new FormData();
    if (imageBuffer) {
      const filename = imageFilename ?? "image.jpg";
      const ext = path.extname(filename).toLowerCase();
      const mimeMap: Record<string, string> = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".tif": "image/tiff",
        ".tiff": "image/tiff",
        ".webp": "image/webp",
      };
      const mime = mimeMap[ext] ?? "image/jpeg";
      const blob = new Blob([new Uint8Array(imageBuffer)], { type: mime });
      form.append("image", blob, filename);
    }
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) continue;
      if (key === "image" || key === "image_filename") continue;
      form.append(key, String(value));
    }
    return form;
  }

  async enhance(req: EnhanceRequest): Promise<SubmitResponse> {
    const isGen = req.model ? isGenerativeEnhanceModel(req.model) : false;
    const endpoint = isGen ? "/enhance-gen/async" : "/enhance/async";
    return this.submitJob(
      endpoint,
      req as unknown as Record<string, unknown>,
      req.image,
      req.image_filename,
    );
  }

  private async submitJob(
    endpoint: string,
    params: Record<string, unknown>,
    imageBuffer?: Buffer,
    imageFilename?: string,
  ): Promise<SubmitResponse> {
    const form = this.buildFormData(params, imageBuffer, imageFilename);
    const resp = await fetch(`${this.baseUrl}${endpoint}`, {
      method: "POST",
      headers: this.headers(),
      body: form,
    });
    if (!resp.ok) {
      const text = await resp.text();
      throw new TopazApiError(
        resp.status,
        `Submit failed: ${resp.status} ${text}`,
      );
    }
    const json = (await resp.json()) as Record<string, unknown>;
    const processId =
      (json.process_id as string) ?? resp.headers.get("X-Process-ID");
    const eta = (json.eta as number) ?? (Number(resp.headers.get("X-ETA")) || 0);
    if (!processId) {
      throw new TopazApiError(0, "No process_id in response");
    }
    return { process_id: processId, eta };
  }

  async getStatus(processId: string): Promise<StatusResponse> {
    const resp = await fetch(`${this.baseUrl}/status/${processId}`, {
      headers: this.headers(),
    });
    if (!resp.ok) {
      const text = await resp.text();
      throw new TopazApiError(
        resp.status,
        `Status check failed: ${resp.status} ${text}`,
      );
    }
    return (await resp.json()) as StatusResponse;
  }

  async getDownloadUrl(processId: string): Promise<DownloadResponse> {
    const resp = await fetch(`${this.baseUrl}/download/${processId}`, {
      headers: this.headers(),
    });
    if (!resp.ok) {
      const text = await resp.text();
      throw new TopazApiError(
        resp.status,
        `Download URL fetch failed: ${resp.status} ${text}`,
      );
    }
    return (await resp.json()) as DownloadResponse;
  }

  async downloadToFile(
    processId: string,
    outputDir: string,
    outputFilename?: string,
  ): Promise<string> {
    const { download_url } = await this.getDownloadUrl(processId);
    const resp = await fetch(download_url);
    if (!resp.ok) {
      throw new TopazApiError(
        resp.status,
        `Image download failed: ${resp.status}`,
      );
    }
    const ct = resp.headers.get("content-type") ?? "image/png";
    const extMap: Record<string, string> = {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/tiff": ".tiff",
    };
    const ext = extMap[ct] ?? ".jpg";
    const filename = outputFilename
      ? `${outputFilename}${ext}`
      : `topaz-${processId}${ext}`;
    const filepath = validateWritePath(path.join(outputDir, filename));
    fs.mkdirSync(path.dirname(filepath), { recursive: true });
    const buffer = Buffer.from(await resp.arrayBuffer());
    fs.writeFileSync(filepath, buffer);
    return filepath;
  }

  async pollUntilComplete(
    processId: string,
    onProgress?: (status: StatusResponse) => void,
  ): Promise<StatusResponse> {
    const startTime = Date.now();
    while (true) {
      const status = await this.getStatus(processId);
      if (onProgress) onProgress(status);
      if (status.status === "Completed") return status;
      if (status.status === "Failed") {
        throw new TopazApiError(0, `Job ${processId} failed`);
      }
      if (status.status === "Cancelled") {
        throw new TopazApiError(0, `Job ${processId} was cancelled`);
      }
      if (Date.now() - startTime > this.timeoutMs) {
        throw new TopazApiError(
          0,
          `Job ${processId} timed out after ${this.timeoutMs / 1000}s`,
        );
      }
      await sleep(this.pollIntervalMs);
    }
  }
}

export class TopazApiError extends Error {
  public statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "TopazApiError";
    this.statusCode = statusCode;
  }
}

export function readImageFile(filePath: string): {
  buffer: Buffer;
  filename: string;
  resolvedPath: string;
} {
  const validatedPath = validateReadPath(filePath);
  const buffer = fs.readFileSync(validatedPath);
  const filename = path.basename(validatedPath);
  return { buffer, filename, resolvedPath: validatedPath };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
