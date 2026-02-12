# @topaz/image-diff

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
      "args": ["-y", "@topaz/image-diff"]
    }
  }
}
```
