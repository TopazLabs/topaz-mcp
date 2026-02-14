# @topazlabs/image-upscale

Enhance and upscale images using Topaz Labs' world-class AI models. Supports upscaling, denoising, sharpening, face enhancement, and creative AI generation — all from your AI assistant.

> Built by [Topaz Labs](https://topazlabs.com) — Emmy Award-winning AI enhancement.

## Install

```bash
npx @topazlabs/image-upscale
```

Requires a Topaz API key. Set the `TOPAZ_API_KEY` environment variable:

```bash
export TOPAZ_API_KEY=your_api_key_here
```

Get your API key at [developer.topazlabs.com](https://developer.topazlabs.com/).

## Claude Desktop Configuration

```json
{
  "mcpServers": {
    "topaz-image-upscale": {
      "command": "npx",
      "args": ["-y", "@topazlabs/image-upscale"],
      "env": {
        "TOPAZ_API_KEY": "your_api_key_here"
      }
    }
  }
}
```

## Tools

### `upscale`
Enhance and upscale an image. Supports model selection, output dimensions, face enhancement, sharpening, denoising, and creative generation.

### `denoise`
Dedicated noise reduction with specialized models for different noise levels.

### `sharpen`
Dedicated sharpening and deblur with models for lens blur, motion blur, and general softness.

### `status`
Check the progress of an ongoing job.

### `models`
List all available models with descriptions.

## Model Reference

### Upscale — Standard (fast)
| Model | Best for |
|---|---|
| Standard V2 | General-purpose photo upscaling |
| Low Resolution V2 | Very low-resolution inputs (<500px) |
| CGI | Digital art, CGI renders, illustrations |
| High Fidelity V2 | High-quality inputs needing max detail preservation |
| Text Refine | Images with text, logos, sharp edges |

### Upscale — Generative (slower, higher quality)
| Model | Best for | Extras |
|---|---|---|
| Redefine | Heavily degraded images | creativity, prompt |
| Recovery V2 | Extremely low-quality / compressed images | creativity |
| Standard MAX | Enhanced general-purpose with AI detail | creativity |
| Wonder | Low-res with text/logos/fine detail | creativity, prompt |
| Bloom | Creative/artistic enhancement | creativity, prompt |

### Sharpen
| Model | Best for |
|---|---|
| Standard | Slightly soft images |
| Strong | Very blurry images |
| Lens Blur | Optical defocus |
| Motion Blur | Camera shake / subject movement |

### Denoise
| Model | Best for |
|---|---|
| Normal | Light noise, max detail preservation |
| Strong | High-ISO images |
| Extreme | Severely noisy images |
| Nyx High Fidelity | Night / low-light photography |

## HTTP Transport

Run as a Streamable HTTP server for remote or browser-based MCP clients:

```bash
# Start HTTP server on port 3001 (default)
TOPAZ_API_KEY=your_key npx @topazlabs/image-upscale --http

# Custom port
TOPAZ_API_KEY=your_key PORT=8080 npx @topazlabs/image-upscale --http
```

The server exposes:
- `POST /mcp` — MCP Streamable HTTP messages
- `GET /mcp` — SSE stream for server-initiated notifications
- `DELETE /mcp` — Session close
- `GET /health` — Health check (returns `200 OK`)

## License

MIT
