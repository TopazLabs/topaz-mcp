# @topazlabs/compare-video

Before/after video comparison MCP server. Free — no API key required.

## Requirements

- **ffmpeg** must be installed and available in PATH
- Node.js 22+

## Tool: `compare`

Compares two videos by extracting a representative frame from each (at the 1-second mark), creating a side-by-side image, and returning metadata for both videos.

### Input

| Parameter | Type | Required | Description |
|---|---|---|---|
| `before` | string | ✅ | Path or URL to "before" video |
| `after` | string | ✅ | Path or URL to "after" video |
| `label_before` | string | | Label for before (default: "Before") |
| `label_after` | string | | Label for after (default: "After") |

### Output

- Side-by-side frame comparison image
- Resolution, duration, codec, and file size for both videos
- File paths for manual playback

## MCP Configuration

```json
{
  "mcpServers": {
    "topaz-compare-video": {
      "command": "npx",
      "args": ["-y", "@topazlabs/compare-video"]
    }
  }
}
```

## HTTP Transport

Run as a Streamable HTTP server for remote or browser-based MCP clients:

```bash
# Start HTTP server on port 3001 (default)
npx @topazlabs/compare-video --http

# Custom port
PORT=8080 npx @topazlabs/compare-video --http
```

The server exposes:
- `POST /mcp` — MCP Streamable HTTP messages
- `GET /mcp` — SSE stream for server-initiated notifications
- `DELETE /mcp` — Session close
- `GET /health` — Health check (returns `200 OK`)
