# Decision Log

## 2026-02-11: @topazlabs/image-upscale package created

### Structure
- Followed same conventions as `@topazlabs/compare-image` (standalone package in `packages/`)
- Used zod v4 (matching SDK dependency) — passed inline schema objects to `server.tool()` instead of `.shape` access which changed in v4
- Tool handlers are plain async functions with typed interfaces (no zod schemas in handlers)

### API Client Design
- Single `client.ts` handles multipart file upload (local path) and JSON body (URL) submissions
- All three endpoints (enhance, denoise, sharpen) share the same submit→poll→download pattern
- `pollUntilComplete()` with 5min default timeout, 2s interval
- Downloads result to `os.tmpdir()` with process_id in filename

### Model Auto-Selection
- Simple heuristic in `autoSelectModel()` — defaults to "Standard V2"
- No image analysis (would need the image loaded); relies on caller hints
- Can be extended later with actual image inspection

### MCP Tool Registration
- Validation done at MCP SDK level via zod schemas in `server.tool()` call
- Additional `image || url` check done in handler since `.refine()` isn't supported in tool schema params

## 2026-02-11: @topazlabs/image-diff and @topazlabs/color-palette

**Decision:** Built two new free MCP utility servers.

**image-diff:**
- Uses Euclidean RGB distance for pixel comparison (simple, effective)
- Threshold is normalized against max possible RGB distance (sqrt(3)*255)
- Diff visualization: magenta for different pixels, dimmed original for matching
- Requires matching dimensions (errors otherwise rather than auto-resizing)

**color-palette:**
- Resizes to 64x64 before analysis for performance (4096 pixels is plenty for clustering)
- Simple k-means with 20 iterations max, early convergence check
- 31 named colors for approximate naming via nearest-neighbor matching
- Contrast-based text color suggestion using WCAG relative luminance formula
- HSL only included in output when format=hsl to keep default output clean

## 2026-02-11: @topazlabs/compare-video and @topazlabs/video-upscale

### compare-video
- **No MCP App viewer** — video in iframes is complex; v1 extracts frames via ffmpeg instead
- Shells out to `ffmpeg`/`ffprobe` directly (no fluent-ffmpeg dependency) — keeps deps minimal
- Gracefully errors if ffmpeg not installed with install link
- Extracts frame at 1s mark, creates side-by-side hstack comparison image
- Returns both `text` and `image` content types (base64 JPEG of comparison)
- Falls back to text-only if frame extraction fails (e.g. very short video)

### video-upscale
- **ASSUMPTION:** Video API endpoints follow same pattern as image API:
  - `POST /v1/video/enhance` (submit), `GET /v1/video/status/{id}` (poll), `GET /v1/video/download/{id}` (download)
  - Multipart form upload for local files, JSON body with `source_url` for URLs
  - Same `process_id` / `status` / `progress` response shape
- **ASSUMPTION:** Video model names (Proteus, Gaia, Artemis, Iris, Nyx, Dione, Themis) based on Topaz Video AI desktop app models; actual API identifiers may differ
- Unlike image-upscale, `upscale` tool does NOT poll to completion — video processing can take very long, so it returns the process_id immediately and the user checks `status` manually
- `status` tool auto-downloads result when job is completed
- Output format options: mp4/mov/mkv (vs image's jpeg/png/tiff)
- Max resolution capped at 7680×4320 (8K) in zod schema
