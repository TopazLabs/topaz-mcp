# @topazlabs — MCP Servers for Image & Video

**Give your AI real eyes and hands for media.** The `@topazlabs` ecosystem is a collection of [Model Context Protocol](https://modelcontextprotocol.io) (MCP) servers that let LLMs like Claude inspect, transform, compare, and enhance images and videos — all from natural language.

Built by [Topaz Labs](https://www.topazlabs.com), the company behind industry-leading AI upscaling and enhancement tools.

---

## Packages

| Package | Description | Tier | Tools |
|---------|-------------|------|------:|
| [`@topazlabs/image-info`](packages/image-info) | Deep image metadata analysis (EXIF, dimensions, color space) | Free | 1 |
| [`@topazlabs/image-convert`](packages/image-convert) | Format conversion (JPEG, PNG, WebP, AVIF, TIFF) | Free | 1 |
| [`@topazlabs/image-resize`](packages/image-resize) | Smart resize with social media presets | Free | 1 |
| [`@topazlabs/image-diff`](packages/image-diff) | Pixel-level image comparison and diff maps | Free | 1 |
| [`@topazlabs/color-palette`](packages/color-palette) | Extract dominant colors and generate palettes | Free | 1 |
| [`@topazlabs/compare-image`](packages/compare-image) | Before/after image comparison with interactive slider UI | Free | 1 |
| [`@topazlabs/compare-video`](packages/compare-video) | Before/after video comparison with frame extraction | Free | 1 |
| [`@topazlabs/image-upscale`](packages/image-upscale) | AI upscaling, denoising, and sharpening via Topaz API | Paid | 5 |
| [`@topazlabs/video-upscale`](packages/video-upscale) | AI video enhancement and upscaling via Topaz API | Paid | 3 |

**Free** packages run entirely locally using [sharp](https://sharp.pixelplumbing.com). **Paid** packages call the [Topaz Labs API](https://www.topazlabs.com) and require an API key.

---

## Quick Start

Every package is a standalone MCP server. Run any of them with `npx`:

```bash
npx @topazlabs/image-upscale
```

No install required. The server starts on stdio and is ready to connect to any MCP client.

### Claude Desktop Configuration

Add any combination of servers to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "topaz-image-info": {
      "command": "npx",
      "args": ["-y", "@topazlabs/image-info"]
    },
    "topaz-image-convert": {
      "command": "npx",
      "args": ["-y", "@topazlabs/image-convert"]
    },
    "topaz-image-resize": {
      "command": "npx",
      "args": ["-y", "@topazlabs/image-resize"]
    },
    "topaz-image-diff": {
      "command": "npx",
      "args": ["-y", "@topazlabs/image-diff"]
    },
    "topaz-color-palette": {
      "command": "npx",
      "args": ["-y", "@topazlabs/color-palette"]
    },
    "topaz-compare-image": {
      "command": "npx",
      "args": ["-y", "@topazlabs/compare-image"]
    },
    "topaz-compare-video": {
      "command": "npx",
      "args": ["-y", "@topazlabs/compare-video"]
    },
    "topaz-image-upscale": {
      "command": "npx",
      "args": ["-y", "@topazlabs/image-upscale"],
      "env": {
        "TOPAZ_API_KEY": "your-api-key"
      }
    },
    "topaz-video-upscale": {
      "command": "npx",
      "args": ["-y", "@topazlabs/video-upscale"],
      "env": {
        "TOPAZ_API_KEY": "your-api-key"
      }
    }
  }
}
```

> **Tip:** You don't need all of them — pick just the servers you need.

---

## Image Upscale — Models Reference

The `@topazlabs/image-upscale` server exposes an `upscale` tool that auto-selects the best model, or you can specify one directly:

| Model | Best For | Max Scale | Creativity | Notes |
|-------|----------|-----------|------------|-------|
| **Standard V2** | General-purpose upscaling | 16× | — | Default. Great for photos, screenshots, web images |
| **Low Resolution** | Very small / heavily compressed images | 16× | — | Recovers detail from tiny sources |
| **Wonder** | Generative upscaling with prompt support | 16× | 1–6 | AI-generates new detail guided by text prompt |
| **Bloom** | Portrait and people photos | 16× | 1–6 | Optimized for skin, hair, and facial features |
| **CGI** | 3D renders, game screenshots, digital art | 16× | 1–6 | Clean upscaling for synthetic/CG imagery |

Additional tools: `denoise` (Normal, Strong, Extreme, Nyx High Fidelity), `sharpen` (Standard, Strong, Lens Blur, Motion Blur), `status`, and `models`.

---

## HTTP Transport (Streamable HTTP)

Every `@topazlabs` server supports the [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2025-03-26/basic/transports#streamable-http) transport for remote hosting, browser-based clients, and integration with platforms like the ChatGPT App Store and Claude Connectors Directory.

### Quick Start

Pass `--http` or set a `PORT` environment variable to switch from stdio to HTTP:

```bash
# Start any server in HTTP mode (default port 3001)
npx @topazlabs/image-info --http

# Custom port
PORT=8080 npx @topazlabs/image-resize --http

# Paid packages — include your API key
TOPAZ_API_KEY=your_key PORT=3002 npx @topazlabs/image-upscale --http
```

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/mcp` | MCP Streamable HTTP messages (JSON-RPC) |
| `GET` | `/mcp` | SSE stream for server-initiated notifications |
| `DELETE` | `/mcp` | Close a session |
| `GET` | `/health` | Health check — returns `200 OK` |

### Session Management

Each client connection gets its own MCP server instance. Sessions are identified by the `mcp-session-id` header, which is returned on initialization and must be included in subsequent requests.

### CORS

All responses include permissive CORS headers (`Access-Control-Allow-Origin: *`) for browser-based MCP clients.

---

## Development

```bash
# Install dependencies
npm install

# Build all packages
npm run build

# Build a single package
cd packages/image-info
npm run build
```

Each package is a self-contained TypeScript project with its own `tsconfig.json`.

---

## License

[MIT](LICENSE) — Copyright (c) 2026 Topaz Labs, Inc.
