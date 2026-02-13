import * as fs from "node:fs";
import * as path from "node:path";
import type { UpscaleRequest, DenoiseRequest, SharpenRequest, ProcessResponse, StatusResponse } from "./types.js";

const BASE_URL = "https://api.topazlabs.com/image/v1";

/** Generative enhance models that use /enhance-gen/async */
const GENERATIVE_ENHANCE_MODELS = new Set(["Redefine", "Recovery V2", "Standard MAX", "Wonder", "Bloom"]);

/** Generative sharpen models that use /sharpen-gen/async */
const GENERATIVE_SHARPEN_MODELS = new Set(["Super Focus V2"]);

function getApiKey(): string {
  const key = process.env.TOPAZ_API_KEY;
  if (!key) throw new Error("TOPAZ_API_KEY environment variable is required");
  return key;
}

function headers(): Record<string, string> {
  return { "X-API-Key": getApiKey() };
}

async function checkResponse(res: Response): Promise<void> {
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Topaz API error ${res.status}: ${body || res.statusText}`);
  }
}

/**
 * Build multipart form data from a local file path + request params.
 */
function buildFormData(
  imagePath: string,
  params: Record<string, unknown>,
): { body: FormData } {
  const form = new FormData();
  const buf = fs.readFileSync(imagePath);
  const ext = path.extname(imagePath).toLowerCase().replace(".", "") || "png";
  const mimeMap: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", tiff: "image/tiff", tif: "image/tiff", webp: "image/webp" };
  const mime = mimeMap[ext] || "application/octet-stream";
  const blob = new Blob([buf], { type: mime });
  form.append("image", blob, path.basename(imagePath));

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      form.append(key, String(value));
    }
  }

  return { body: form };
}

/**
 * Build JSON body for URL-based submissions.
 */
function buildJsonBody(sourceUrl: string, params: Record<string, unknown>): { body: string; contentType: string } {
  const payload: Record<string, unknown> = { source_url: sourceUrl };
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      payload[key] = value;
    }
  }
  return { body: JSON.stringify(payload), contentType: "application/json" };
}

async function submitJob(
  endpoint: string,
  imagePath: string | undefined,
  sourceUrl: string | undefined,
  params: Record<string, unknown>,
): Promise<ProcessResponse> {
  const url = `${BASE_URL}${endpoint}`;
  let res: Response;

  if (imagePath) {
    const { body } = buildFormData(imagePath, params);
    res = await fetch(url, { method: "POST", headers: headers(), body });
  } else if (sourceUrl) {
    const { body, contentType } = buildJsonBody(sourceUrl, params);
    res = await fetch(url, {
      method: "POST",
      headers: { ...headers(), "Content-Type": contentType },
      body,
    });
  } else {
    throw new Error("Either image path or URL is required");
  }

  await checkResponse(res);
  return (await res.json()) as ProcessResponse;
}

export async function submitUpscale(
  imagePath: string | undefined,
  sourceUrl: string | undefined,
  req: UpscaleRequest,
): Promise<ProcessResponse> {
  const { source_url: _su, ...params } = req;
  const isGen = req.model ? GENERATIVE_ENHANCE_MODELS.has(req.model) : false;
  const endpoint = isGen ? "/enhance-gen/async" : "/enhance/async";
  return submitJob(endpoint, imagePath, sourceUrl, params);
}

export async function submitDenoise(
  imagePath: string | undefined,
  sourceUrl: string | undefined,
  req: DenoiseRequest,
): Promise<ProcessResponse> {
  const { source_url: _su, ...params } = req;
  return submitJob("/denoise/async", imagePath, sourceUrl, params);
}

export async function submitSharpen(
  imagePath: string | undefined,
  sourceUrl: string | undefined,
  req: SharpenRequest,
): Promise<ProcessResponse> {
  const { source_url: _su, ...params } = req;
  const isGen = req.model ? GENERATIVE_SHARPEN_MODELS.has(req.model) : false;
  const endpoint = isGen ? "/sharpen-gen/async" : "/sharpen/async";
  return submitJob(endpoint, imagePath, sourceUrl, params);
}

export async function getStatus(processId: string): Promise<StatusResponse> {
  const res = await fetch(`${BASE_URL}/status/${processId}`, { headers: headers() });
  await checkResponse(res);
  return (await res.json()) as StatusResponse;
}

export async function pollUntilComplete(
  processId: string,
  timeoutMs = 300_000,
  intervalMs = 2_000,
): Promise<StatusResponse> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const status = await getStatus(processId);
    if (status.status === "Completed" || status.status === "Failed" || status.status === "Cancelled") {
      return status;
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Job ${processId} timed out after ${timeoutMs / 1000}s`);
}

export async function downloadResult(processId: string, outputPath: string): Promise<string> {
  // Two-step download: get download URL, then fetch the file
  const metaRes = await fetch(`${BASE_URL}/download/${processId}`, { headers: headers() });
  await checkResponse(metaRes);
  const { download_url } = (await metaRes.json()) as { download_url: string };

  const fileRes = await fetch(download_url);
  if (!fileRes.ok) {
    throw new Error(`Failed to download file: ${fileRes.status} ${fileRes.statusText}`);
  }
  const buf = Buffer.from(await fileRes.arrayBuffer());
  fs.writeFileSync(outputPath, buf);
  return outputPath;
}
