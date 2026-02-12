# Decision Log

## 2026-02-11: @topaz/image-upscale package created

### Structure
- Followed same conventions as `@topaz/compare-image` (standalone package in `packages/`)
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
