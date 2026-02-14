# @topazlabs/mcp

**AI image enhancement for LLMs.** An [MCP server](https://modelcontextprotocol.io) that lets Claude, ChatGPT, and other AI assistants enhance and compare images using [Topaz Labs](https://www.topazlabs.com) AI.

## Quick Start

```bash
TOPAZ_API_KEY=<your-api-key> npx @topazlabs/mcp
```

Get an API key at [topazlabs.com](https://www.topazlabs.com).

### Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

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

### HTTP Mode

For remote access or hosting:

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
model: "Wonder"                 # Optional: auto-selects if omitted
```

**Size options:** `{ width, height }` for exact, `{ width }` or `{ height }` for proportional, `{ scale }` for a multiplier. If omitted, images under 4K are auto-upscaled to 4K width.

**Models:**

| Model | Type | Best for |
|-------|------|----------|
| Standard V2 | standard | General photos (default for ≥4K) |
| Low Resolution V2 | standard | Tiny images, thumbnails |
| CGI | standard | Digital art, renders, illustrations |
| High Fidelity V2 | standard | High-quality sources needing upscale |
| Text Refine | standard | Screenshots, documents, text-heavy images |
| Redefine | generative | Creative reinterpretation |
| Recovery V2 | generative | Old or damaged photos |
| Standard MAX | generative | Maximum quality, slower |
| Wonder | generative | Low-res images, text, logos (default for <4K) |
| Bloom | generative | Stylistic/artistic enhancement |

### `compare`

Side-by-side comparison with draggable slider, zoom to 400%, and keyboard shortcuts.

```
before: "original.jpg"          # Required
after: "enhanced.jpg"           # Required
label_before: "Original"        # Optional
label_after: "Enhanced"         # Optional
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `TOPAZ_API_KEY` | Yes | Topaz Labs API key |
| `MCP_AUTH_TOKEN` | HTTP mode | Bearer token for client authentication |
| `PORT` | HTTP mode | Listening port (default: 3001). Setting this enables HTTP mode |
| `MCP_CORS_ORIGIN` | No | Allowed CORS origin (default: deny all) |
| `TOPAZ_TRUST_PROXY` | No | Trust `X-Forwarded-For` header for rate limiting behind a proxy |

## Architecture

```
packages/mcp/
  src/
    api/        — Topaz API client, types, model definitions
    apps/       — Viewer HTML (built with Vite)
    lib/        — Security, HTTP transport, URL fetching utilities
    tools/      — enhance and compare tool handlers
    server.ts   — MCP server setup and tool registration
    main.ts     — Entry point (stdio/HTTP transport selection)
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

## Hosting

The server supports two transports:

- **Stdio** (default) — for local MCP clients like Claude Desktop
- **Streamable HTTP** (`--http` flag or `PORT` env var) — for remote access

### Deploy with Docker

```dockerfile
FROM node:20-slim
WORKDIR /app
COPY package*.json ./
COPY packages/ packages/
RUN npm ci && npm run build
ENV PORT=3001
EXPOSE 3001
CMD ["node", "packages/mcp/dist/main.js", "--http"]
```

```bash
docker build -t topaz-mcp .
docker run -p 3001:3001 \
  -e TOPAZ_API_KEY=<key> \
  -e MCP_AUTH_TOKEN=<token> \
  topaz-mcp
```

### Deploy to a platform (Railway, Render, Fly.io)

Set these environment variables in your platform dashboard:

- `TOPAZ_API_KEY` — your API key
- `MCP_AUTH_TOKEN` — a secret token for client auth
- `PORT` — provided automatically by most platforms

Build command: `npm ci && npm run build`
Start command: `node packages/mcp/dist/main.js --http`

The `/health` endpoint returns `{"status":"ok"}` for load balancer health checks.

### Security features (built-in)

- Bearer token authentication (`MCP_AUTH_TOKEN`)
- Rate limiting (100 req/min per IP)
- Request body size limit (50 MB)
- Session management (30 min TTL, max 100 concurrent)
- CORS restriction (`MCP_CORS_ORIGIN`)
- Graceful shutdown on SIGTERM/SIGINT

## License

MIT — [Topaz Labs](https://www.topazlabs.com)
