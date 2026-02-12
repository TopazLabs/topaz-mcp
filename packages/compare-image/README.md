# @topaz/compare-image

Beautiful before/after image comparison viewer — a free MCP server with an interactive slider, zoom, and pan.

![Before/After Viewer Screenshot](https://via.placeholder.com/800x400?text=Before+%2F+After+Comparison+Viewer)

## Install

```bash
npx @topaz/compare-image
```

## Claude Desktop Config

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "compare-image": {
      "command": "npx",
      "args": ["-y", "@topaz/compare-image"]
    }
  }
}
```

Then ask Claude: *"Compare these two images"* and provide before/after file paths or URLs.

## Features

- 🎚️ **Draggable slider** — smooth vertical divider between before and after
- 🔍 **Zoom** — scroll or double-click to zoom 100%→200%→400%, great for seeing detail
- 🖐️ **Pan** — drag to move around when zoomed in
- 🔄 **Toggle** — switch between full before, split, or full after views
- 🏷️ **Labels** — customizable labels for each side
- 📐 **Metadata** — shows image dimensions
- 🌙 **Dark theme** — clean, modern design
- ⌨️ **Keyboard** — `1`/`2`/`3` for views, `+`/`-` to zoom, `0` to fit

## Tool: `compare`

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `before` | string | ✅ | — | Path or URL to the "before" image |
| `after` | string | ✅ | — | Path or URL to the "after" image |
| `label_before` | string | — | `"Before"` | Label for the before side |
| `label_after` | string | — | `"After"` | Label for the after side |

Supports **JPG, PNG, WebP, TIFF** images.

## License

MIT — Built by [Topaz Labs](https://topazlabs.com)
