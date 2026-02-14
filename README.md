# @topazlabs/mcp

**AI image enhancement for LLMs.** An [MCP server](https://modelcontextprotocol.io) that lets Claude, ChatGPT, and other AI assistants enhance and compare images using [Topaz Labs](https://www.topazlabs.com) AI.

## Quick Start

```bash
npx @topazlabs/mcp
```

### Claude Desktop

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

### HTTP Mode

```bash
TOPAZ_API_KEY=<key> MCP_AUTH_TOKEN=<token> PORT=3001 npx @topazlabs/mcp --http
```

## Tools

| Tool | Description |
|------|-------------|
| `enhance` | Enhance an image using Topaz Labs AI — upscale, sharpen, denoise |
| `compare` | Compare two images with an interactive before/after slider viewer |

### `enhance`

Send an image, get back an enhanced version. Auto-selects the best model and target resolution.

```
image: "photo.jpg"              # Local path or URL (required)
size: { scale: 2 }              # Optional: exact dims, single dim, or scale factor
model: "Wonder"                 # Optional: auto-selects based on image size
```

### `compare`

Side-by-side comparison with draggable slider, zoom to 400%, and keyboard shortcuts.

```
before: "original.jpg"          # Required
after: "enhanced.jpg"           # Required
label_before: "Original"        # Optional
label_after: "Enhanced"         # Optional
```

## Architecture

```
packages/
  shared/     — Security, HTTP transport, URL fetching (shared utilities)
  mcp/        — The MCP server (enhance + compare tools, viewer UI)
```

## Development

```bash
npm install
npm run build
npm test
```

## License

MIT — [Topaz Labs](https://www.topazlabs.com)
