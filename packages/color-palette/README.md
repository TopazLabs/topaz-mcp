# @topazlabs/color-palette

Extract dominant colors and generate palettes from images. Free, no API key required.

## Tool: `palette`

Analyzes an image and extracts its dominant colors using k-means clustering.

### Input

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `image` | string | yes | — | Path or URL to image |
| `count` | integer | no | 6 | Number of colors to extract (1–20) |
| `format` | string | no | hex | Output format: `hex`, `rgb`, or `hsl` |

### Output

- Array of dominant colors, each with:
  - Hex value
  - RGB values
  - Approximate color name
  - Image coverage percentage
  - Suggested text color (white/black) for contrast
- Overall brightness (dark/medium/light)
- Overall saturation (muted/moderate/vibrant)

## Usage

```json
{
  "mcpServers": {
    "color-palette": {
      "command": "npx",
      "args": ["-y", "@topazlabs/color-palette"]
    }
  }
}
```

## HTTP Transport

Run as a Streamable HTTP server for remote or browser-based MCP clients:

```bash
# Start HTTP server on port 3001 (default)
npx @topazlabs/color-palette --http

# Custom port
PORT=8080 npx @topazlabs/color-palette --http
```

The server exposes:
- `POST /mcp` — MCP Streamable HTTP messages
- `GET /mcp` — SSE stream for server-initiated notifications
- `DELETE /mcp` — Session close
- `GET /health` — Health check (returns `200 OK`)
