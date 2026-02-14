# @topazlabs/mcp

AI image enhancement and comparison for LLMs via the [Model Context Protocol](https://modelcontextprotocol.io).

Built by [Topaz Labs](https://www.topazlabs.com) — the company behind industry-leading AI upscaling and enhancement tools.

## Quick Start

```bash
npx @topazlabs/mcp
```

No install required. The server starts on stdio and connects to any MCP client.

## Configuration

### Claude Desktop

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "topaz": {
      "command": "npx",
      "args": ["-y", "@topazlabs/mcp"],
      "env": {
        "TOPAZ_API_KEY": "<your-api-key>"
      }
    }
  }
}
```

### HTTP Mode (hosted)

```bash
TOPAZ_API_KEY=<key> MCP_AUTH_TOKEN=<token> PORT=3001 npx @topazlabs/mcp --http
```

## Tools

### `enhance`

Enhance an image using Topaz Labs AI. Upscales, sharpens, and improves quality.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `image` | string | ✅ | Local file path or URL |
| `size` | object | | Output size spec (see below) |
| `model` | string | | Model name (auto-selects if omitted) |

**Size options:**

```json
{ "width": 1920, "height": 1080 }  // Exact dimensions
{ "width": 1920 }                   // Scale proportionally
{ "height": 1080 }                  // Scale proportionally
{ "scale": 2.5 }                    // Multiply original dimensions
```

Blank defaults to auto-upscale: images under 4K get upscaled to 4K width; images already 4K+ stay at 1x.

**Auto model selection:**

| Image Size | Default Model |
|-----------|--------------|
| Under 4K | Wonder |
| 4K+ | Standard V2 (with face enhancement) |

**Available models:** Standard V2, Low Resolution V2, CGI, High Fidelity V2, Text Refine, Redefine, Recovery V2, Standard MAX, Wonder, Bloom

### `compare`

Compare two images side-by-side with an interactive before/after slider viewer.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `before` | string | ✅ | Path or URL to the "before" image |
| `after` | string | ✅ | Path or URL to the "after" image |
| `label_before` | string | | Label for before image (default: "Before") |
| `label_after` | string | | Label for after image (default: "After") |

**Viewer features:** Draggable slider, zoom (100%/200%/400%), pan, keyboard shortcuts (1/2/3 for before/split/after).

## API Key

Get your API key at [topazlabs.com](https://www.topazlabs.com). Set it as the `TOPAZ_API_KEY` environment variable.

## License

MIT
