# @topazlabs/image-resize

Smart image resize with social media presets. MCP server, no API key required.

## Features

- Resize to custom dimensions or popular presets
- 13 built-in presets: Instagram, Twitter, LinkedIn, Facebook, YouTube, 4K, 8K, 1080p, print sizes
- Configurable fit mode (cover, contain, fill, inside, outside)

## Presets

| Preset              | Dimensions  |
|---------------------|-------------|
| `instagram-square`  | 1080 × 1080 |
| `instagram-portrait`| 1080 × 1350 |
| `instagram-story`   | 1080 × 1920 |
| `twitter`           | 1600 × 900  |
| `linkedin`          | 1200 × 627  |
| `facebook-cover`    | 820 × 312   |
| `youtube-thumbnail` | 1280 × 720  |
| `4k`                | 3840 × 2160 |
| `8k`                | 7680 × 4320 |
| `1080p`             | 1920 × 1080 |
| `print-4x6`         | 1800 × 1200 |
| `print-8x10`        | 3000 × 2400 |
| `print-11x14`       | 3300 × 4200 |

## Install & Run

```bash
npx @topazlabs/image-resize
```

## MCP Configuration

```json
{
  "mcpServers": {
    "image-resize": {
      "command": "npx",
      "args": ["@topazlabs/image-resize"]
    }
  }
}
```

## Tool: `resize`

| Parameter | Type    | Required | Description                        |
|-----------|---------|----------|------------------------------------|
| `image`   | string  | no*      | Path to source image               |
| `url`     | string  | no*      | URL to source image                |
| `width`   | integer | no       | Target width                       |
| `height`  | integer | no       | Target height                      |
| `preset`  | string  | no       | Size preset name                   |
| `fit`     | string  | no       | cover, contain, fill, inside, outside |
| `output`  | string  | no       | Output path                        |

*One of `image` or `url` must be provided. One of `width`/`height` or `preset` required.

### Example

```json
{
  "image": "/photos/hero.jpg",
  "preset": "youtube-thumbnail"
}
```

## HTTP Transport

Run as a Streamable HTTP server for remote or browser-based MCP clients:

```bash
# Start HTTP server on port 3001 (default)
npx @topazlabs/image-resize --http

# Custom port
PORT=8080 npx @topazlabs/image-resize --http
```

The server exposes:
- `POST /mcp` — MCP Streamable HTTP messages
- `GET /mcp` — SSE stream for server-initiated notifications
- `DELETE /mcp` — Session close
- `GET /health` — Health check (returns `200 OK`)

## License

MIT
