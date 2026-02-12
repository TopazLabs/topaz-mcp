# @topaz/image-info

Deep image metadata analysis MCP server. No API key required.

## Features

- Dimensions, megapixels, format, color space, bit depth
- File size, EXIF presence, ICC profile info
- Channel statistics (min, max, mean, std dev)
- Estimated noise level and JPEG compression quality estimate

## Install & Run

```bash
npx @topaz/image-info
```

Or install globally:

```bash
npm install -g @topaz/image-info
topaz-image-info
```

## MCP Configuration

```json
{
  "mcpServers": {
    "image-info": {
      "command": "npx",
      "args": ["@topaz/image-info"]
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

## License

MIT
