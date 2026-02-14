# @topazlabs/image-diff

Pixel-level image comparison MCP server. Free, no API key required.

## Tool: `diff`

Compares two images pixel-by-pixel and generates a visual diff overlay.

### Input

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `image_a` | string | yes | — | Path or URL to first image |
| `image_b` | string | yes | — | Path or URL to second image |
| `threshold` | number | no | 0.1 | Color distance threshold (0–1) |
| `output` | string | no | temp file | Path to save diff visualization |

### Output

- Total pixels compared
- Number of different pixels
- Similarity percentage
- Path to diff visualization (different pixels shown in magenta, matching pixels dimmed)
- Image dimensions

**Note:** Both images must have identical dimensions.

## Usage

```json
{
  "mcpServers": {
    "image-diff": {
      "command": "npx",
      "args": ["-y", "@topazlabs/image-diff"]
    }
  }
}
```

## HTTP Transport

Run as a Streamable HTTP server for remote or browser-based MCP clients:

```bash
# Start HTTP server on port 3001 (default)
npx @topazlabs/image-diff --http

# Custom port
PORT=8080 npx @topazlabs/image-diff --http
```

The server exposes:
- `POST /mcp` — MCP Streamable HTTP messages
- `GET /mcp` — SSE stream for server-initiated notifications
- `DELETE /mcp` — Session close
- `GET /health` — Health check (returns `200 OK`)
