# @topazlabs/mcp

**AI image enhancement for LLMs.** An [MCP server](https://modelcontextprotocol.io) that lets Claude and other MCP-compatible AI assistants enhance images using [Topaz Labs](https://www.topazlabs.com) AI.

## Quick Start

### Claude Desktop

Add to your Claude Desktop config:

- **macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "Topaz Labs": {
      "command": "npx",
      "args": ["-y", "@topazlabs/mcp"],
      "env": {
        "TOPAZ_API_KEY": "<your-api-key>"
      }
    }
  }
}
```

Get an API key at [topazlabs.com](https://www.topazlabs.com).

## Compatibility

This server uses **stdio transport**, which is supported by all major MCP desktop clients:

| Client | Status |
|--------|--------|
| Claude Desktop / Cowork | ✅ |
| Cursor | ✅ |
| Windsurf | ✅ |
| VS Code (Copilot) | ✅ |
| Cline | ✅ |
| Claude Code | ✅ |
| Zed | ✅ |

HTTP streaming transport (for ChatGPT, remote agents, web/mobile clients) is not yet supported but may be added in a future release.

## Tool

### `image-enhance`

Send an image, get back an enhanced version. Defaults to Standard V2 and auto-upscales to 2K.

```
image: "~/Photos/photo.jpg"     # Local path or URL (required)
size: { scale: 2 }              # Optional: exact dims, single dim, or scale factor
model: "Standard V2"            # Optional: defaults to Standard V2
```

**Size options:** `{ width, height }` for exact, `{ width }` or `{ height }` for proportional, `{ scale }` for a multiplier. If omitted, images under 2K are auto-upscaled to 2K width.

**Models:**

| Model | Type | Best for |
|-------|------|----------|
| Standard V2 | standard | General photos (default) |
| Low Resolution V2 | standard | Tiny images, thumbnails |
| CGI | standard | Digital art, renders, illustrations |
| High Fidelity V2 | standard | High-quality sources needing upscale |
| Redefine | generative | Creative reinterpretation |
| Recover 3 | generative | Low-res images, old photos |
| Standard MAX | generative | Maximum quality, slower |
| Wonder 2 | generative | Nature photography, portraits, fine detail |

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `TOPAZ_API_KEY` | Yes | Topaz Labs API key |

## Architecture

```
packages/mcp/
  src/
    api/        — Topaz API client, types, model definitions
    lib/        — Path security, URL fetching utilities
    tools/      — enhance tool handler
    server.ts   — MCP server setup and tool registration
    main.ts     — Entry point (stdio transport)
test/           — Vitest test suite
```

## Development

```bash
npm install
npm run build
npm test
```

Use `npm run dev -w packages/mcp` to watch for changes during development.

## Publishing to npm

```bash
# 1. Build and test
npm run build && npm test

# 2. Publish
npm publish -w packages/mcp
```

To bump the version before publishing:

```bash
npm version patch -w packages/mcp
```

> **Note:** `"access": "public"` is configured in `.npmrc` (required for scoped packages). Make sure you're logged in to an npm account that has access to the `@topazlabs` scope: `npm login`.

## License

MIT — [Topaz Labs](https://www.topazlabs.com)
