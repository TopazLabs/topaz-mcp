# @topaz/compare-video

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
      "args": ["-y", "@topaz/compare-video"]
    }
  }
}
```
