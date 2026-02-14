# @topazlabs/video-upscale

AI video enhancement and upscaling via Topaz Labs Video API. Paid — requires a Topaz API key.

## Setup

Set the `TOPAZ_API_KEY` environment variable.

## Tools

### `upscale`

Submit a video for AI enhancement. Returns a process ID for async tracking.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `video` | string | | Local file path to video |
| `url` | string | | URL to video (alternative) |
| `model` | string | | Model name (default: Proteus) |
| `output_width` | integer | | Output width in pixels |
| `output_height` | integer | | Output height in pixels |
| `output_format` | string | | mp4, mov, or mkv (default: mp4) |

### `status`

Check job progress. Auto-downloads result when complete.

| Parameter | Type | Required | Description |
|---|---|---|---|
| `process_id` | string | ✅ | Process ID from upscale submission |

### `models`

List available video enhancement models. No input required.

## MCP Configuration

```json
{
  "mcpServers": {
    "topaz-video-upscale": {
      "command": "npx",
      "args": ["-y", "@topazlabs/video-upscale"],
      "env": {
        "TOPAZ_API_KEY": "your-api-key"
      }
    }
  }
}
```

## HTTP Transport

Run as a Streamable HTTP server for remote or browser-based MCP clients:

```bash
# Start HTTP server on port 3001 (default)
TOPAZ_API_KEY=your_key npx @topazlabs/video-upscale --http

# Custom port
TOPAZ_API_KEY=your_key PORT=8080 npx @topazlabs/video-upscale --http
```

The server exposes:
- `POST /mcp` — MCP Streamable HTTP messages
- `GET /mcp` — SSE stream for server-initiated notifications
- `DELETE /mcp` — Session close
- `GET /health` — Health check (returns `200 OK`)
