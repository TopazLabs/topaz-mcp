import * as fs from "node:fs";
import * as path from "node:path";
import type { VideoEnhanceRequest, ProcessResponse, StatusResponse } from "./types.js";

const BASE_URL = "https://api.topazlabs.com/image/v1";

/** Maximum file size for video upload (500 MB). */
const MAX_VIDEO_FILE_SIZE = 500 * 1024 * 1024;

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

function buildFormData(
  videoPath: string,
  params: Record<string, unknown>,
): FormData {
  // Check file size before reading into memory
  const stat = fs.statSync(videoPath);
  if (stat.size > MAX_VIDEO_FILE_SIZE) {
    throw new Error(
      `Video file is ${(stat.size / (1024 * 1024)).toFixed(0)} MB, which exceeds the ${MAX_VIDEO_FILE_SIZE / (1024 * 1024)} MB limit. ` +
      `Please use a smaller file or provide a URL instead.`,
    );
  }

  const form = new FormData();
  const buf = fs.readFileSync(videoPath);
  const ext = path.extname(videoPath).toLowerCase().replace(".", "") || "mp4";
  const mimeMap: Record<string, string> = {
    mp4: "video/mp4",
    mov: "video/quicktime",
    mkv: "video/x-matroska",
    avi: "video/x-msvideo",
    webm: "video/webm",
  };
  const mime = mimeMap[ext] || "video/mp4";
  const blob = new Blob([buf], { type: mime });
  form.append("video", blob, path.basename(videoPath));

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      form.append(key, String(value));
    }
  }

  return form;
}

export async function submitEnhance(
  videoPath: string | undefined,
  sourceUrl: string | undefined,
  req: VideoEnhanceRequest,
): Promise<ProcessResponse> {
  const url = `${BASE_URL}/video/enhance/async`;
  const { source_url: _su, ...params } = req;
  let res: Response;

  if (videoPath) {
    const form = buildFormData(videoPath, params);
    res = await fetch(url, { method: "POST", headers: headers(), body: form });
  } else if (sourceUrl) {
    const payload: Record<string, unknown> = { source_url: sourceUrl, ...params };
    res = await fetch(url, {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } else {
    throw new Error("Either video path or URL is required");
  }

  await checkResponse(res);
  return (await res.json()) as ProcessResponse;
}

export async function getStatus(processId: string): Promise<StatusResponse> {
  const res = await fetch(`${BASE_URL}/video/status/${processId}`, { headers: headers() });
  await checkResponse(res);
  return (await res.json()) as StatusResponse;
}

export async function downloadResult(processId: string, outputPath: string): Promise<string> {
  // Two-step download: get download URL, then fetch the file
  const metaRes = await fetch(`${BASE_URL}/video/download/${processId}`, { headers: headers() });
  await checkResponse(metaRes);
  const { download_url } = (await metaRes.json()) as { download_url: string };

  const fileRes = await fetch(download_url);
  if (!fileRes.ok) {
    throw new Error(`Failed to download video: ${fileRes.status} ${fileRes.statusText}`);
  }
  const buf = Buffer.from(await fileRes.arrayBuffer());
  fs.writeFileSync(outputPath, buf);
  return outputPath;
}
