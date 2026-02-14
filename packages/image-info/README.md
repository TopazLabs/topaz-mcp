# @topazlabs/image-info

Deep image metadata analysis MCP server. No API key required.

## Features

- Dimensions, megapixels, format, color space, bit depth
- File size, EXIF presence, ICC profile info
- Channel statistics (min, max, mean, std dev)
- Estimated noise level and JPEG compression quality estimate

## Install & Run

```bash
npx @topazlabs/image-info
```

Or install globally:

```bash
npm install -g @topazlabs/image-info
topaz-image-info
```

## MCP Configuration

```json
{
  "mcpServers": {
    "image-info": {
      "command": "npx",
      "args": ["@topazlabs/image-info"]
    }
  }
}
```

## Tool: `info`

| Parameter | Type   | Required | Description          |
|-----------|--------|----------|----------------------|
| `image`   | string | no*      | Path to image file   |
| `url`     | string | no*      | URL to image         |

*One of `image` or `url` must be provided.

### Example

```json
{
  "image": "/path/to/photo.jpg"
}
```

Returns dimensions, format, color space, file size, EXIF/ICC info, noise estimate, quality estimate, and per-channel statistics.

## HTTP Transport

Run as a Streamable HTTP server for remote or browser-based MCP clients:

```bash
# Start HTTP server on port 3001 (default)
npx @topazlabs/image-info --http

# Custom port
PORT=8080 npx @topazlabs/image-info --http
```

The server exposes:
- `POST /mcp` — MCP Streamable HTTP messages
- `GET /mcp` — SSE stream for server-initiated notifications
- `DELETE /mcp` — Session close
- `GET /health` — Health check (returns `200 OK`)

## License

MIT
