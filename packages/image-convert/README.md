# @topazlabs/image-convert

Image format conversion MCP server. No API key required.

## Features

- Convert between JPEG, PNG, WebP, TIFF, and AVIF
- Input support: JPEG, PNG, WebP, TIFF, AVIF, HEIC, HEIF, GIF, RAW
- Adjustable quality for lossy formats
- Reports before/after file sizes

## Install & Run

```bash
npx @topazlabs/image-convert
```

## MCP Configuration

```json
{
  "mcpServers": {
    "image-convert": {
      "command": "npx",
      "args": ["@topazlabs/image-convert"]
    }
  }
}
```

## Tool: `convert`

| Parameter | Type    | Required | Description                              |
|-----------|---------|----------|------------------------------------------|
| `image`   | string  | no*      | Path to source image                     |
| `url`     | string  | no*      | URL to source image                      |
| `format`  | string  | yes      | Target: jpeg, png, webp, tiff, avif      |
| `quality` | integer | no       | Compression quality 1-100 (lossy)        |
| `output`  | string  | no       | Output path (defaults to same dir)       |

*One of `image` or `url` must be provided.

### Example

```json
{
  "image": "/photos/input.heic",
  "format": "webp",
  "quality": 85
}
```

## HTTP Transport

Run as a Streamable HTTP server for remote or browser-based MCP clients:

```bash
# Start HTTP server on port 3001 (default)
npx @topazlabs/image-convert --http

# Custom port
PORT=8080 npx @topazlabs/image-convert --http
```

The server exposes:
- `POST /mcp` — MCP Streamable HTTP messages
- `GET /mcp` — SSE stream for server-initiated notifications
- `DELETE /mcp` — Session close
- `GET /health` — Health check (returns `200 OK`)

## License

MIT
