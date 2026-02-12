# @topaz/image-convert

Image format conversion MCP server. No API key required.

## Features

- Convert between JPEG, PNG, WebP, TIFF, and AVIF
- Input support: JPEG, PNG, WebP, TIFF, AVIF, HEIC, HEIF, GIF, RAW
- Adjustable quality for lossy formats
- Reports before/after file sizes

## Install & Run

```bash
npx @topaz/image-convert
```

## MCP Configuration

```json
{
  "mcpServers": {
    "image-convert": {
      "command": "npx",
      "args": ["@topaz/image-convert"]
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

## License

MIT
