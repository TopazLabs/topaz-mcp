# @topaz/color-palette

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
      "args": ["-y", "@topaz/color-palette"]
    }
  }
}
```
